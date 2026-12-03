#!/bin/bash
# Gradle build for Arche Oculus.
# Produces a PROPER Gradle-built APK (ArcheOculus1_0_6.apk) — the manual
# aapt2/javac/d8 build produces APKs that crash on launch on Android 17, so
# Gradle is the only way to get a working build in this VM.
#
# Run from the project root:  ./gradle-build.sh
# Output: ArcheOculus1_0_6.apk  (package com.archeoculus.app)
# Also copies the same bytes to arche-oculus-debug.apk for convenience.
set -e
cd "$(dirname "$0")/android"

export JAVA_HOME=/home/hatch/.jdks/temurin-21
export PATH="$JAVA_HOME/bin:$PATH"
# Gradle runs as root in this VM, so the JVM's user.home is /root — but the
# init script, proxy config and caches live in /home/hatch/.gradle. Point
# Gradle at the right user home or the local-repo init script is never read.
export GRADLE_USER_HOME=/home/hatch/.gradle
# The VM's sandbox intercepts IPv4 loopback TCP (127.0.0.1) in JVM processes
# (Gradle's daemon/worker IPC then fails with "Broken pipe" / "Never received
# a connection"). IPv6 loopback (::1) is NOT intercepted, so force the JVM
# to prefer IPv6 loopback for all Gradle IPC. JAVA_TOOL_OPTIONS applies to
# every JVM Gradle forks (client + worker daemon).
export JAVA_TOOL_OPTIONS="-Djava.net.preferIPv6Addresses=true"

GRADLE=/home/hatch/gradle/gradle-8.11.1/bin/gradle
# --no-daemon: no persistent daemon (its IPC is also broken by the IPv4
# interception when JAVA_TOOL_OPTIONS is absent). --offline: never touch the
# network; every artifact resolves from ~/maven-repo via the init script.
"$GRADLE" --no-daemon --offline :app:assembleDebug

cp app/build/outputs/apk/debug/app-debug.apk ../ArcheOculus1_0_6.apk
cp app/build/outputs/apk/debug/app-debug.apk ../arche-oculus-debug.apk
cd ..
echo "DONE: ./ArcheOculus1_0_6.apk ($(stat -c%s ArcheOculus1_0_6.apk) bytes)"
/home/hatch/Android/Sdk/build-tools/35.0.0/aapt2 dump badging ArcheOculus1_0_6.apk 2>/dev/null | grep -E "package:|targetSdkVersion|uses-permission"
sha256sum ArcheOculus1_0_6.apk
