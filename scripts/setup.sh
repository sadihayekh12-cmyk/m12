#!/bin/bash
set -e
sudo apt-get update -y
sudo apt-get install -y curl unzip jq git libcurl4 openssl python3

mkdir -p server
cd server

# Download latest Minecraft Bedrock Dedicated Server for Linux
DOWNLOAD_URL=$(curl -sL -A "Mozilla/5.0" "https://net-secondary.web.minecraft-services.net/api/v1.0/download/links" | jq -r '.result.links[] | select(.downloadType=="serverBedrockLinux") | .downloadUrl')
if [ -z "$DOWNLOAD_URL" ] || [ "$DOWNLOAD_URL" == "null" ]; then
  DOWNLOAD_URL="https://www.minecraft.net/bedrockdedicatedserver/bin-linux/bedrock-server-1.21.51.02.zip"
fi

echo "Downloading Bedrock Server from $DOWNLOAD_URL..."
curl -L -A "Mozilla/5.0" -o bedrock-server.zip "$DOWNLOAD_URL"
unzip -o bedrock-server.zip
rm -f bedrock-server.zip
chmod +x bedrock_server

# Configure server.properties (Cracked / online-mode=false, Cheats/Education enabled)
if [ -f server.properties ]; then
  sed -i 's/online-mode=true/online-mode=false/g' server.properties
  sed -i 's/allow-cheats=false/allow-cheats=true/g' server.properties
  sed -i 's/server-name=Dedicated Server/server-name=Sadi Al-Hayek Server/g' server.properties
fi

# Install playit.gg agent
curl -SsL https://playit-cloud.github.io/ppa/key.gpg | gpg --dearmor | sudo tee /etc/apt/trusted.gpg.d/playit.gpg >/dev/null
echo "deb [signed-by=/etc/apt/trusted.gpg.d/playit.gpg] https://playit-cloud.github.io/ppa/data ./" | sudo tee /etc/apt/sources.list.d/playit-cloud.list
sudo apt-get update -y
sudo apt-get install -y playit

echo "Setup complete!"
