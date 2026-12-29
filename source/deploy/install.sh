#!/bin/bash
# Installs or updates the industry directory as a system service on a Linux server (route B in the guide).
# Run as root from the unzipped folder:  sudo bash deploy/install.sh
# It does not install Node.js, MySQL or Redis and does not change Plesk settings; see the INSTALL guide.
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
DEST=/opt/industry-directory
SVC=industry-directory

[ "$(id -u)" -eq 0 ] || { echo "Run as root (sudo)."; exit 1; }
command -v node >/dev/null || { echo "Node.js is not installed. Install Node.js 22.12 or newer (24 or 26 LTS recommended)."; exit 1; }
NV=$(node -p "process.versions.node")
node -e "const [a,b]=process.versions.node.split('.').map(Number); process.exit(a>22||(a==22&&b>=12)?0:1)" || { echo "Node.js $NV found; 22.12 or newer is needed."; exit 1; }
NODE_BIN=$(readlink -f "$(command -v node)")

id industry >/dev/null 2>&1 || useradd --system --user-group --home-dir "$DEST" --shell /usr/sbin/nologin industry
mkdir -p "$DEST/data"
# Program files are replaced on every update; .env and data/ are kept.
for d in dist web prisma seed node_modules; do
  if [ -d "$DEST/$d" ]; then mv "$DEST/$d" "$DEST/.old-$d-$$"; fi
  cp -a "$HERE/$d" "$DEST/$d"
done
cp -a "$HERE/package.json" "$HERE/package-lock.json" "$HERE/app.cjs" "$HERE/.env.example" "$DEST/"
for d in dist web prisma seed node_modules; do if [ -d "$DEST/.old-$d-$$" ]; then mv "$DEST/.old-$d-$$" "/tmp/industry-directory-old-$d-$$"; fi; done
if [ ! -f "$DEST/.env" ]; then install -m 0640 "$HERE/.env.example" "$DEST/.env"; NEWCFG=1; else NEWCFG=0; fi
chown -R root:industry "$DEST"; chmod 0640 "$DEST/.env"
chown -R industry:industry "$DEST/data"; chmod 0750 "$DEST/data"
sed "s#/usr/bin/node#$NODE_BIN#" "$HERE/deploy/industry-directory.service" > /etc/systemd/system/$SVC.service
systemctl daemon-reload
systemctl enable $SVC >/dev/null
if [ "$NEWCFG" = 1 ] || grep -q "CHANGE-ME" "$DEST/.env"; then
  echo
  echo "Installed. Now put the database address, user and password in:  $DEST/.env"
  echo "then start the service:   systemctl start $SVC"
  echo "and read the setup key:   cat $DEST/data/setup-key.txt   (written a few seconds after the first start)"
else
  systemctl restart $SVC
  echo "Updated and restarted. Status: systemctl status $SVC   Log: journalctl -u $SVC -e"
fi
echo "The replaced program files were moved to /tmp/industry-directory-old-*-$$ (you can delete them)."
