#!/bin/sh
# Exercise the standalone install and wget enrollment dependency with no
# access to a real package manager or firewall.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
extract() {
  sed -n '/^ensure_nftables() (/,/^) <\/dev\/null/p' "$1"
}
extract "$root/install.sh" > "$tmp/regular"
extract "$root/go-backend/internal/http/handler/enrollment.sh" > "$tmp/enroll"
test -s "$tmp/regular"
cmp "$tmp/regular" "$tmp/enroll"
. "$tmp/regular"

mkdir "$tmp/bin"
export calls="$tmp/calls"
cat > "$tmp/manager" <<'SH'
#!/bin/sh
echo "${0##*/} $*" >> "$calls"
case "$*" in
  *update) exit 0 ;;
  *nftables) [ -z "${fail_install:-}" ] || exit 1
    /bin/cp "$PATH/../probe" "$PATH/nft" ;;
  *) exit 1 ;;
esac
SH
cat > "$tmp/probe" <<'SH'
#!/bin/sh
echo "nft $*" >> "$calls"
[ "$*" = "list tables" ] && [ -z "${deny:-}" ]
SH
chmod +x "$tmp/manager" "$tmp/probe"

for manager in apt-get apk dnf yum pacman zypper xbps-install emerge; do
  rm -f "$tmp/bin/"*
  cp "$tmp/manager" "$tmp/bin/$manager"
  : > "$calls"
  (PATH="$tmp/bin"; ensure_nftables; ensure_nftables) > "$tmp/out" 2>&1
  test "$(grep -c "^$manager .*nftables$" "$calls")" = 1
  test "$(grep -cx 'nft list tables' "$calls")" = 2
  test "$(grep -c '已就绪' "$tmp/out")" = 2
done
(PATH="$tmp/bin"; export deny=1; ensure_nftables) > "$tmp/out" 2>&1
grep -q 'NET_ADMIN' "$tmp/out"
rm "$tmp/bin/nft"
(PATH="$tmp/bin"; export fail_install=1; ensure_nftables) > "$tmp/out" 2>&1
grep -q '未能安装' "$tmp/out"
rm -f "$tmp/bin/"*
(PATH="$tmp/bin"; ensure_nftables) > "$tmp/out" 2>&1
grep -q '未能安装' "$tmp/out"
echo 'nftables installer tests passed'
