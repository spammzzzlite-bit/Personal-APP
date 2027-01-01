#!/bin/bash
# Uses the app on an emulated phone, with a made-up online copy on this computer: coming in, a shortcut, a shared link, steps.
set -uo pipefail
mkdir -p /tmp/pictures
C=http://localhost:8799/api
ask() { curl -s -X "$1" "$C$2" -H 'X-Personal-App: 1' -H 'Content-Type: application/json' -H 'Authorization: Bearer testkey' ${3:+-d "$3"}; }
see() { adb exec-out screencap -p > "/tmp/pictures/$1.png"; }
for _ in $(seq 30); do ask GET /devices | grep -q devices && break; sleep 2; done
adb shell settings put global window_animation_scale 0
adb reverse tcp:8799 tcp:8799
adb install /tmp/signed.apk
adb logcat -c
adb shell am start -W -n app.personal/.Main; sleep 4; see 1-before
DAY=$(date +%F)
ask POST /sync "{\"since\":0,\"changes\":[[\"todos/t1\",{\"id\":\"t1\",\"date\":\"$DAY\",\"time\":null,\"minutes\":null,\"text\":\"Buy notebooks\",\"kind\":\"other\",\"done\":false,\"created\":\"$DAY\",\"changed\":\"$DAY\"},0]]}" | head -c 300; echo
CODE=$(ask POST /pair '{}' | sed 's/.*"code":"\([0-9a-f]*\)".*/\1/')
adb shell "am start -W -a android.intent.action.VIEW -d 'personalapp://open?at=http%3A%2F%2Flocalhost%3A8799&join=$CODE'"; sleep 12; see 2-home
adb shell "am start -W -a android.intent.action.VIEW -d 'personalapp://do/spend'"; sleep 4; see 3-spend
adb shell input text 'chai%s20'; sleep 1; adb shell input keyevent ENTER; sleep 3; see 4-spent
adb shell "am start -W -a android.intent.action.SEND -t text/plain -n app.personal/.Main --es android.intent.extra.TEXT 'How to cook https://example.com/rice'"; sleep 4; see 5-shared
adb shell pm grant app.personal android.permission.health.READ_STEPS; adb shell am force-stop app.personal; adb shell am start -W -n app.personal/.Main; sleep 8; see 6-again
adb shell svc wifi disable; adb shell svc data disable; adb reverse --remove-all; adb shell am force-stop app.personal; adb shell am start -W -n app.personal/.Main; sleep 8; see 7-no-net
adb logcat -d -s PersonalApp:V AndroidRuntime:E chromium:E | tail -60 | tee /tmp/pictures/log.txt
ask GET /download > /tmp/pictures/data.json
node -e "
const h = JSON.parse(require('fs').readFileSync('/tmp/pictures/data.json')).health
console.log('spends', h.spends.length, 'slips', h.slips.length, 'todos', h.todos.length, 'steps', h.steps.length)
if (h.spends.length !== 1 || h.slips.length !== 1) process.exit(1)"
