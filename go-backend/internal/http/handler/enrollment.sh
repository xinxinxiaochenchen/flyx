#!/bin/sh
# POSIX sh, shared by the two standalone installers. Only install the CLI;
# starting nftables.service can replace the host's existing firewall rules.
ensure_nftables() (
  # Do not give package scripts the agent's private working directory or umask.
  set +e
  cd / || exit 0
  umask 022
  if ! command -v nft >/dev/null 2>&1; then
    echo '正在安装 nftables，用于节点流量统计…'
    if command -v apt-get >/dev/null 2>&1; then
      export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=l
      apt-get -o Acquire::Retries=1 update || echo '软件源更新失败，尝试使用已有索引。' >&2
      apt-get -o DPkg::Lock::Timeout=60 install -y --no-install-recommends --no-remove nftables
    elif command -v apk >/dev/null 2>&1; then
      apk add --no-cache nftables
    elif command -v zypper >/dev/null 2>&1; then
      zypper --non-interactive install --no-recommends nftables
    elif command -v dnf >/dev/null 2>&1; then
      dnf install -y nftables
    elif command -v yum >/dev/null 2>&1; then
      yum install -y nftables
    elif command -v pacman >/dev/null 2>&1; then
      pacman -S --needed --noconfirm nftables
    elif command -v xbps-install >/dev/null 2>&1; then
      xbps-install -Sy nftables
    elif command -v emerge >/dev/null 2>&1; then
      emerge --ask=n net-firewall/nftables
    fi
  fi
  if ! command -v nft >/dev/null 2>&1; then
    echo '警告：未能安装 nftables，节点无法统计流量或执行流量限额，请手动安装。' >&2
  elif ! nft list tables >/dev/null 2>&1; then
    echo '警告：已安装 nftables，但无法读取规则表。请检查内核支持和 NET_ADMIN 权限。' >&2
  else
    echo 'nftables 已就绪。'
  fi
) </dev/null

# Never begin installation if the script download stops partway through.
main() {
set -eu
code=${FLYX_CODE:-}
unset FLYX_CODE
umask 077
die() { echo "$*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || die '请以 root 执行'
[ "$(uname -s)" = Linux ] || die '仅支持 Linux'
[ "${#code}" = 43 ] || die '请复制完整的接入命令'
case "$code" in *[!a-zA-Z0-9_-]*) die '接入码无效';; esac
host='__HOST__'
dir=/etc/flyx-agent
case "$(uname -m)" in
  x86_64|amd64) arch=amd64; sum=ed0abda89aef2609e2e4244d89ab904d2858e4b13241c495ab0bce5d0f6a1c5b ;;
  aarch64|arm64) arch=arm64; sum=f97c6a24df89fb8cf4e3ba8ed49fc5683c067f9ef7507ba9599b2908359b6a54 ;;
  *) die '仅支持 amd64 和 arm64' ;;
esac
if [ -d /run/systemd/system ] && command -v systemctl >/dev/null; then
  init=systemd
elif command -v rc-service >/dev/null && command -v rc-update >/dev/null; then
  init=openrc
else
  die '需要 systemd 或 OpenRC'
fi
[ ! -e /etc/flux_agent/config.json ] || die '检测到旧版 Agent，未修改'
if command -v docker >/dev/null && (docker container inspect flyx-agent >/dev/null 2>&1 || docker container inspect flux_agent >/dev/null 2>&1); then
  die '已存在 Docker Agent，未修改'
fi
mkdir -p "$dir"
cd "$dir"
mkdir .enrolling 2>/dev/null || die '已有接入任务，请勿重复运行'
trap 'rm -rf .enrolling' EXIT
[ ! -e config.json ] && [ ! -e flyx-agent ] || die '本机已安装 Agent，未重复注册'

echo '正在下载并校验 FLYX Agent 3.12.2'
wget -T 30 -O .enrolling/agent "__SOURCE__$arch" || die '下载 Agent 失败'
echo "$sum  .enrolling/agent" | sha256sum -c -
chmod 755 .enrolling/agent

# Reuse the same random receipt after a lost response. Never send machine-id.
if [ ! -f .enroll-proof ]; then
  od -An -N32 -tx1 /dev/urandom | tr -d ' \n' > .enrolling/proof
  mv .enrolling/proof .enroll-proof
fi
addresses=${FLYX_IP:-}
if [ -z "$addresses" ]; then
  addresses=$(ip -o addr show scope global 2>/dev/null | awk '!/ tentative | deprecated / {split($4,a,"/"); print a[1]}' || true)
  if ! printf '%s\n' "$addresses" | grep -E '^[0-9]+\.' | grep -Ev '^(10\.|172\.(1[6-9]|2[0-9]|3[01])\.|192\.168\.|100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.)' >/dev/null; then
    v4=$(wget -qT 5 -O - https://api.ipify.org 2>/dev/null || true)
    addresses="$addresses
$v4"
  fi
  if ! printf '%s\n' "$addresses" | grep -Eq '^[23][a-fA-F0-9]+:'; then
    v6=$(wget -qT 5 -O - https://api6.ipify.org 2>/dev/null || true)
    addresses="$addresses
$v6"
  fi
fi

# Send only IP literals and hex credentials. Keep both credentials out of
# process arguments and URLs, including on BusyBox wget.
ips=$(printf '%s\n' "$addresses" | awk '{for(i=1;i<=NF;i++) if ($i ~ /^[0-9a-fA-F:.]+$/) printf "%s+", $i}')
[ -n "$ips" ] || die '未检测到公网地址，请指定 FLYX_IP 后重试'
printf 'code=%s&proof=%s&addresses=%s' "$code" "$(cat .enroll-proof)" "$ips" > .enrolling/request
wget -T 30 -O .enrolling/reply --post-file=.enrolling/request \
  "https://$host/api/v1/node/enroll/register" || die '接入失败，请检查命令是否已使用或过期，以及公网地址是否可用'
secret=$(cat .enrolling/reply)
case "$secret" in ''|*[!a-f0-9]*) die '节点凭据无效';; esac
[ "${#secret}" = 32 ] || die '节点凭据长度错误'
ensure_nftables
printf '{"addr":"%s","secret":"%s"}\n' "$host" "$secret" > .enrolling/config
[ -e gost.json ] || echo '{}' > gost.json
mv .enrolling/config config.json
mv .enrolling/agent flyx-agent
rm -f .enroll-proof
if [ "$init" = systemd ]; then
  cat > /etc/systemd/system/flyx-agent.service <<'UNIT'
[Unit]
Description=FLYX Agent
After=network.target
[Service]
WorkingDirectory=/etc/flyx-agent
ExecStart=/etc/flyx-agent/flyx-agent
Environment=GODEBUG=disablethp=1
Restart=on-failure
RestartSec=5
[Install]
WantedBy=multi-user.target
UNIT
  chmod 644 /etc/systemd/system/flyx-agent.service
  systemctl daemon-reload
  systemctl enable --now flyx-agent
  systemctl is-active --quiet flyx-agent
else
  cat > /etc/init.d/flyx-agent <<'RC'
#!/sbin/openrc-run
directory=/etc/flyx-agent
command=/etc/flyx-agent/flyx-agent
command_background=true
pidfile=/run/flyx-agent.pid
depend() { need net; }
RC
  chmod 755 /etc/init.d/flyx-agent
  rc-update add flyx-agent default
  rc-service flyx-agent start
fi
echo '服务器已注册，Agent 已启动。请在面板查看在线状态。'
}
main
