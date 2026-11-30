#!/bin/bash
cd /workspaces/$(basename "$GITHUB_REPOSITORY")

# Sync mods from /mods folder into server
mkdir -p server/behavior_packs server/resource_packs mods
if [ "$(ls -A mods 2>/dev/null)" ]; then
  echo "Loading custom addons..."
  for f in mods/*.mcaddon mods/*.mcpack mods/*.zip; do
    [ -e "$f" ] || continue
    unzip -o "$f" -d /tmp/addon_extract
    cp -rn /tmp/addon_extract/* server/behavior_packs/ 2>/dev/null || true
    rm -rf /tmp/addon_extract
  done
fi

# Restore saved world if exists in repo
if [ -d "saved_worlds" ] && [ "$(ls -A saved_worlds 2>/dev/null)" ]; then
  mkdir -p server/worlds
  cp -rn saved_worlds/* server/worlds/
fi

# Start playit tunnel in background if secret key is configured
if [ -n "$PLAYIT_SECRET" ]; then
  nohup playit --secret "$PLAYIT_SECRET" > /tmp/playit.log 2>&1 &
else
  nohup playit > /tmp/playit.log 2>&1 &
fi

# Start Bedrock Server
cd server
LD_LIBRARY_PATH=. ./bedrock_server > /tmp/bedrock_console.log 2>&1 &
SERVER_PID=$!

# Auto-shutdown watcher: checks every 60s, stops if 0 players for 15 mins
EMPTY_MINUTES=0
sleep 30
while kill -0 $SERVER_PID 2>/dev/null; do
  sleep 60
  ONLINE_COUNT=$(grep -c "Player connected" /tmp/bedrock_console.log || true)
  DISCONN_COUNT=$(grep -c "Player disconnected" /tmp/bedrock_console.log || true)
  ACTIVE=$((ONLINE_COUNT - DISCONN_COUNT))

  if [ "$ACTIVE" -le 0 ]; then
    EMPTY_MINUTES=$((EMPTY_MINUTES + 1))
  else
    EMPTY_MINUTES=0
  fi

  if [ "$EMPTY_MINUTES" -ge 15 ]; then
    echo "No players for 15 minutes. Saving world and shutting down..."
    kill -SIGINT $SERVER_PID
    sleep 10
    cd /workspaces/$(basename "$GITHUB_REPOSITORY")
    mkdir -p saved_worlds
    cp -r server/worlds/* saved_worlds/ 2>/dev/null || true
    git config user.name "Sadi-MC-Bot"
    git config user.email "bot@users.noreply.github.com"
    git add saved_worlds
    git commit -m "Auto-save world before shutdown" || true
    git push || true
    gh codespace stop -c "$CODESPACE_NAME" || sudo poweroff
    break
  fi
done
