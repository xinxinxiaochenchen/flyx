import { Bookmark, X } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import { realitySNIs } from "@/api";
import { useI18n } from "@/i18n";
import { Button } from "@/shadcn-bridge/heroui/button";
import { Input } from "@/shadcn-bridge/heroui/input";

interface Props {
  sni: string;
  dest: string;
  onSniChange: (value: string) => void;
  onDestChange: (value: string) => void;
}

export function RealityDomains({
  sni,
  dest,
  onSniChange,
  onDestChange,
}: Props) {
  const { t } = useI18n();
  const [domains, setDomains] = useState<string[]>([]);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const current = sni.trim().toLowerCase().replace(/\.$/, "");
  const saved = domains.includes(current);

  useEffect(() => {
    let active = true;

    realitySNIs({ action: "list" })
      .then((res) => {
        if (!active) return;
        if (res.code === 0 && Array.isArray(res.data)) setDomains(res.data);
        else setFailed(true);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setBusy(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const update = async (action: "save" | "remove", domain: string) => {
    setBusy(true);
    try {
      const res = await realitySNIs({ action, domain });

      if (res.code !== 0 || !Array.isArray(res.data)) {
        toast.error(t(res.msg || "更新常用域名失败"));

        return;
      }
      setDomains(res.data);
      setFailed(false);
    } catch {
      toast.error(t("更新常用域名失败"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-lg border border-divider p-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input
          autoCapitalize="none"
          autoCorrect="off"
          className="min-w-0"
          description={t("请选择支持 TLS 1.3 的网站")}
          endContent={
            <Button
              color="primary"
              disabled={busy || !current || saved}
              size="sm"
              startContent={
                <Bookmark className={saved ? "fill-current" : ""} size={14} />
              }
              type="button"
              variant="light"
              onPress={() => update("save", current)}
            >
              {t(saved ? "已保存" : "保存域名")}
            </Button>
          }
          label={t("伪装域名 (SNI)")}
          placeholder="www.example.com"
          spellCheck={false}
          value={sni}
          variant="bordered"
          onChange={(event) => onSniChange(event.target.value)}
        />
        <Input
          description={t("留空使用伪装域名的 443 端口")}
          label={t("目标地址 (dest)")}
          placeholder={(sni.trim() || "www.example.com") + ":443"}
          value={dest}
          variant="bordered"
          onChange={(event) => onDestChange(event.target.value)}
        />
      </div>
      {failed && (
        <p className="text-xs text-warning">{t("读取常用域名失败")}</p>
      )}
      {domains.length > 0 && (
        <div className="flex max-h-36 flex-wrap items-center gap-2 overflow-y-auto">
          <span className="text-xs text-default-500">{t("常用域名")}</span>
          {domains.map((domain) => (
            <div
              key={domain}
              className={`flex max-w-full items-center rounded-lg text-sm ${domain === current ? "bg-primary/10 text-primary" : "bg-default-100"}`}
            >
              <button
                aria-pressed={domain === current}
                className="min-w-0 break-all py-2 pl-3 text-left hover:underline"
                type="button"
                onClick={() => onSniChange(domain)}
              >
                {domain}
              </button>
              <button
                aria-label={t("移除常用域名 {domain}", { domain })}
                className="shrink-0 p-2.5 text-default-500 hover:text-danger"
                disabled={busy}
                type="button"
                onClick={() => update("remove", domain)}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
