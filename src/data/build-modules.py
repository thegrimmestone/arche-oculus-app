#!/usr/bin/env python3
"""Build the Arche Oculus module repositories from Nexon's public metadata.

Reads /tmp/module.json and /tmp/stat.json (re-fetch from
https://open.api.nexon.com/static/tfd/meta/en/ first if stale) and
writes BOTH files in full from scratch (the data is entirely derived
from Nexon's metadata — there is no manual content to preserve):
  - src/data/modules.json         Descendant-class modules, keyed by NAME
                                  (Descendant names are unique). Ancestor
                                  modules (module_type == 'Ancestors') are
                                  EXCLUDED entirely — the app gets their info
                                  from the profile API instead.
  - src/data/weapon-modules.json  Weapon-class modules, keyed by MODULE ID.
                                  Weapon names are NOT unique (the same name
                                  appears once per weapon class, and variants
                                  with the same name AND class can have
                                  different effects, e.g. Fire Enhancement
                                  252031004 vs 252091005), so the module ID
                                  — which the profile API provides for each
                                  equipped module — is the only exact key.

Parsing rules (same as the original Descendant builder, see
src/data/modules-README.md):
  - A module_stat line is a parseable flat effect ONLY if it fully matches
    <Stat Name> <signed number>[%]<[+|x]> AND the stat name is a known
    stat (from stat.json, plus the three extra names below).
  - "Adds {Attr} ATK equal to {pct}%[x] of {Base} ATK" is recorded as an
    effect with op 'AddsAttrAtk' (value = the pct, ofStat = the base
    stat), because the pct scales with the module's level and so must
    live per-level inside `levels`, not as a single module-level
    `special`. The computation resolves it to an Add on the attribute
    ATK equal to pct% of the weapon's base ATK.
  - Anything else (conditionals, skill descriptions, trigger-module
    blocks, "This Module is no longer available.") is NOT parsed — it
    is stored verbatim per level under `text` (the unparsed lines joined
    with '\n'), so the app can show the module's function. A module
    whose value is only such text (MP Collector, Shield Charge, Trigger
    modules, Decimator, ...) has empty `levels` entries and a `text`
    entry; a module with both flat lines and text lines (e.g. Insulated
    Conductor: "Electrocution Immunity" + "Electric Resistance +7%[x]")
    has both. Nothing is invented — `text` is Nexon's own wording.
  - levels keys are Nexon's 0-based level; the app converts the profile's
    enchantLevel with metaLevel = enchantLevel, clamped to max level.
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
MODULE_JSON = Path('/tmp/module.json')
STAT_JSON = Path('/tmp/stat.json')
DESC_OUT = HERE / 'modules.json'
WEAPON_OUT = HERE / 'weapon-modules.json'

# Stat names not in Nexon's stat.json (see modules-README.md).
EXTRA_STATS = {'Incoming Damage Reduction', 'MP Cost per Reload', 'Weak Point DMG per Stack'}

FLAT_RE = re.compile(r'^(.+?)\s+([+-]\d+(?:\.\d+)?)(%)?\[(x|\+)\]$')
ADDS_RE = re.compile(r'^Adds\s+(.+?)\s+ATK equal to\s+([+-]?\d+(?:\.\d+)?)%\[x\] of\s+(.+?)\s+ATK$')
# The six "Fixes Max X at 1" sub-modules (Extreme / Overwhelming HP, Shield,
# DEF): "Fixes {X} at 1, and increases {Y} by {pct}%[x] of {X}". Parsed
# into `special` (kind 'fix') so computeEffectiveStats can apply the
# conversion; the line itself also stays in `text` as the module's
# function description. The percentages are identical at every level.
FIX_RE = re.compile(r'^Fixes\s+(.+?)\s+at\s+1,\s+and increases\s+(.+?)\s+by\s+([+-]?\d+(?:\.\d+)?)%\[x\]\s+of\s+(.+)$')


def parse_value(text, known_stats):
    """Parse one module_stat value string.

    Returns (effects, special, unparsed) where effects is a list of
    {stat, value, op, pct}, special is a 'fix' dict for the six "Fixes
    Max X at 1" sub-modules (or None), and unparsed is the list of lines
    that are NOT parseable flat effects (conditional sentences, skill
    descriptions, trigger-module blocks, "This Module is no longer
    available.") — returned verbatim so the caller can store them as
    the module's function text. A "Fixes ..." line is BOTH parsed into
    `special` AND kept in `unparsed` (it is the module's function text
    as well as its computation).

    The "Adds {Attr} ATK equal to {pct}%[x] of {Base} ATK" pattern is
    recorded as an effect with op 'AddsAttrAtk' (value = the pct, and
    ofStat = the base stat it is a percentage of), because the pct
    scales with the module's level and so must live per-level, not as
    a single module-level special. The computation resolves it to an
    Add on `stat` equal to pct% of the weapon's `ofStat`.
    """
    effects = []
    special = None
    unparsed = []
    for line in (text or '').split('\n'):
        line = line.strip()
        if not line:
            continue
        m = FIX_RE.match(line)
        if m:
            # Nexon's text says "increases Max DEF", but the stat itself
            # is named 'DEF' (base stats use Max HP / Max Shield / DEF).
            to_stat = m.group(2).strip()
            if to_stat == 'Max DEF':
                to_stat = 'DEF'
            special = {
                'kind': 'fix',
                'fixStat': m.group(1).strip(),
                'fixValue': 1,
                'fromStat': m.group(4).strip(),
                'pct': float(m.group(3)),
                'toStat': to_stat,
            }
            unparsed.append(line)
            continue
        m = ADDS_RE.match(line)
        if m:
            effects.append({
                'stat': m.group(1).strip() + ' ATK',
                'value': float(m.group(2)),
                'op': 'AddsAttrAtk',
                'ofStat': m.group(3).strip() + ' ATK',
                'pct': True,
            })
            continue
        m = FLAT_RE.match(line)
        if not m:
            unparsed.append(line)
            continue
        stat, num, pct, op = m.group(1).strip(), float(m.group(2)), m.group(3) == '%', m.group(4)
        if stat not in known_stats:
            unparsed.append(line)
            continue
        effects.append({
            'stat': stat,
            'value': num,
            'op': 'Multiply' if op == 'x' else 'Add',
            'pct': pct,
        })
    return effects, special, unparsed


def build_entry(mod, known_stats):
    levels = {}
    text = {}
    special = None
    for lv in mod.get('module_stat') or []:
        eff, sp, unparsed = parse_value(lv.get('value'), known_stats)
        levels[str(lv['level'])] = eff
        if unparsed:
            text[str(lv['level'])] = '\n'.join(unparsed)
        if sp is not None:
            special = sp
    entry = {
        'id': mod['module_id'],
        'tier': mod['module_tier_id'],
        'type': mod.get('module_type'),
        'levels': levels,
        'special': special,
    }
    if text:
        entry['text'] = text
    return entry


def main():
    modules = json.loads(MODULE_JSON.read_text())
    stats = json.loads(STAT_JSON.read_text())
    known_stats = {s['stat_name'] for s in stats} | EXTRA_STATS

    # --- Descendant repository: rebuilt in full from module.json (the
    # data is entirely derived from Nexon's metadata — there is no manual
    # content to preserve). Ancestor modules are excluded; verify every
    # other Descendant module is present.
    ancestor_names = {m['module_name'] for m in modules if m.get('module_type') == 'Ancestors'}
    descendant_mods = [m for m in modules
                       if m.get('module_class') == 'Descendant' and m.get('module_type') != 'Ancestors']
    existing = {}
    for mod in descendant_mods:
        entry = build_entry(mod, known_stats)
        entry['class'] = 'Descendant'
        existing[mod['module_name']] = entry
    # Keep the file sorted by name for stable diffs.
    existing = dict(sorted(existing.items()))
    DESC_OUT.write_text(json.dumps(existing, indent=1, sort_keys=False) + '\n')

    # --- Weapon repository: keyed by module ID (names collide).
    weapon_mods = [m for m in modules if m.get('module_class') != 'Descendant']
    weapon_repo = {}
    for mod in weapon_mods:
        entry = build_entry(mod, known_stats)
        entry['name'] = mod['module_name']
        entry['class'] = mod.get('module_class')
        weapon_repo[mod['module_id']] = entry
    weapon_repo = dict(sorted(weapon_repo.items()))
    WEAPON_OUT.write_text(json.dumps(weapon_repo, indent=1, sort_keys=False) + '\n')

    # --- Coverage report.
    def count_flat(repo):
        n_mod = sum(1 for e in repo.values() if any(e['levels'].values()))
        n_eff = sum(len(v) for e in repo.values() for v in e['levels'].values())
        n_special = sum(1 for e in repo.values() if e.get('special'))
        n_text = sum(1 for e in repo.values() if e.get('text'))
        n_text_only = sum(1 for e in repo.values() if e.get('text') and not any(e['levels'].values()))
        return n_mod, n_eff, n_special, n_text, n_text_only

    d_mod, d_eff, d_sp, d_txt, d_txt_only = count_flat(existing)
    w_mod, w_eff, w_sp, w_txt, w_txt_only = count_flat(weapon_repo)
    print(f'Descendant repo: {len(existing)} modules ({d_mod} with flat effects, {d_eff} effect entries, {d_sp} with special, {d_txt} with function text, {d_txt_only} text-only)')
    print(f'Weapon repo: {len(weapon_repo)} modules ({w_mod} with flat effects, {w_eff} effect entries, {w_sp} with special, {w_txt} with function text, {w_txt_only} text-only)')
    from collections import Counter
    print('Weapon repo by class:', dict(Counter(e['class'] for e in weapon_repo.values())))
    print(f'Total non-Ancestor modules in repo: {len(existing) + len(weapon_repo)} '
          f'(Nexon total {len(modules)} - {len(ancestor_names)} Ancestor = {len(modules) - len(ancestor_names)})')
    print(f'Ancestor modules excluded: {len(ancestor_names)}')


if __name__ == '__main__':
    main()
