import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Copy, Terminal } from "lucide-react";
import toast from "react-hot-toast";

import { issueEnrollment, listEnrollments, revokeEnrollment } from "@/api";
import { useVisiblePolling } from "@/hooks/use-visible-polling";
import { useI18n } from "@/i18n";
import { Button } from "@/shadcn-bridge/heroui/button";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalHeader,
} from "@/shadcn-bridge/heroui/modal";
import { copyWithToast } from "@/utils/clipboard";

interface PendingServer {
  id: string;
  command: string;
  expires: number;
}

export function EnrollmentModal({
  open,
  onChange,
  onRegistered,
}: {
  open: boolean;
  onChange: (open: boolean) => void;
  onRegistered: () => void;
}) {
  const { t, locale } = useI18n();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<PendingServer>();
  const [error, setError] = useState("");

  const check = useCallback(async () => {
    if (!pending || !open || busy) return;
    try {
      const res = await listEnrollments();

      if (res.code !== 0 || !res.data) throw new Error(res.msg);
      const grant = res.data.find((item) => item.id === pending.id);

      if (!grant) {
        setPending(undefined);
        setError(t("命令已失效，请重新生成"));
      } else if (grant.used) {
        setPending(undefined);
        setName("");
        onChange(false);
        onRegistered();
        toast.success(t("已添加服务器 {name}", { name: grant.name }));
      } else {
        setError("");
      }
    } catch {
      setError(t("暂时无法查询接入状态"));
    }
  }, [pending, open, busy, t, onChange, onRegistered]);

  useEffect(() => {
    void check();
  }, [check]);
  useVisiblePolling(check, 4000, open && !!pending);

  const issue = async () => {
    if (busy || !name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await issueEnrollment(name.trim());

      if (res.code !== 0 || !res.data) {
        setError(res.msg || t("生成失败"));

        return;
      }
      setName(name.trim());
      setPending(res.data);
      await copyWithToast(res.data.command, t("已复制"));
    } catch {
      setError(t("网络错误，请重试"));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!pending || busy) return;
    setBusy(true);
    try {
      const res = await revokeEnrollment(pending.id);

      if (res.code !== 0) throw new Error(res.msg);
      setPending(undefined);
      setError("");
    } catch {
      setError(t("停用失败"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen={open}
      scrollBehavior="inside"
      size="md"
      onOpenChange={onChange}
    >
      <ModalContent>
        <ModalHeader className="flex items-center gap-2">
          <Terminal className="size-5" />
          {t("一键接入")}
        </ModalHeader>
        <ModalBody className="gap-4 pb-6">
          {pending ? (
            <>
              <div>
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="size-4 shrink-0 text-success" />
                  <span className="break-all">{name}</span>
                </div>
                <p className="mt-2 text-sm text-default-500">
                  {t(
                    "在目标服务器上以 root 执行以下 wget 命令，运行后自动添加。",
                  )}
                </p>
              </div>
              <pre className="select-all overflow-auto whitespace-pre-wrap break-all rounded-xl bg-zinc-950 p-4 font-mono text-xs leading-5 text-zinc-100">
                {pending.command}
              </pre>
              <p className="text-xs text-default-500">
                {t("仅限一台服务器使用，{time} 到期。请勿公开命令。", {
                  time: new Date(pending.expires).toLocaleTimeString(locale, {
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                })}
              </p>
              <div className="flex gap-2">
                <Button isDisabled={busy} variant="bordered" onPress={cancel}>
                  {t("撤销并修改")}
                </Button>
                <Button
                  className="flex-1"
                  color="primary"
                  startContent={<Copy className="size-4" />}
                  onPress={() =>
                    void copyWithToast(pending.command, t("已复制"))
                  }
                >
                  {t("复制命令")}
                </Button>
              </div>
            </>
          ) : (
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void issue();
              }}
            >
              <label className="block text-sm font-medium">
                {t("服务器名称")}
                <input
                  required
                  autoComplete="off"
                  className="mt-2 h-11 w-full rounded-xl bg-default-100 px-3 text-base text-foreground"
                  disabled={busy}
                  maxLength={100}
                  placeholder={t("例如 香港 01")}
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
              <p className="text-sm text-default-500">
                {t("输入名称即可，安装时自动识别公网 IPv4 和 IPv6。")}
              </p>
              <Button
                className="w-full"
                color="primary"
                isDisabled={busy || !name.trim()}
                startContent={<Copy className="size-4" />}
                type="submit"
              >
                {t("生成并复制安装命令")}
              </Button>
            </form>
          )}
          {error && (
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
          )}
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
