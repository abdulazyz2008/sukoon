#!/bin/bash
# Needs: apt install openjdk-21-jdk libandroid-23-java aapt apksigner zipalign dalvik-exchange
set -e; cd "$(dirname "$0")"; J=/usr/lib/android-sdk/platforms/android-23/android.jar; rm -rf out; mkdir -p out/gen out/cls out/t
javac -nowarn -d out/t src/in/sukoon/app/{PrayerTimes,Masjid,Decider}.java test/T.java && java -cp out/t T
python3 web/build.py; TZ=Asia/Kolkata node test/core.test.js | tail -1; aapt package -f -m -J out/gen -M AndroidManifest.xml -S res -A assets -I $J -F out/a.apk
javac -nowarn -Xlint:-options -source 8 -target 8 -bootclasspath $J -d out/cls out/gen/in/sukoon/app/R.java src/in/sukoon/app/*.java
dalvik-exchange --dex --min-sdk-version=26 --output=out/classes.dex out/cls
(cd out && aapt add a.apk classes.dex >/dev/null); zipalign -f 4 out/a.apk out/b.apk
[ -f test.keystore ] || keytool -genkeypair -keystore test.keystore -storepass sukoon-test -alias test -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Sukoon test build" 2>/dev/null
apksigner sign --ks test.keystore --ks-pass pass:sukoon-test --out Sukoon-test-0.2.apk out/b.apk
apksigner verify --verbose Sukoon-test-0.2.apk | head -5; aapt dump badging Sukoon-test-0.2.apk | head -4; ls -l Sukoon-test-0.2.apk
