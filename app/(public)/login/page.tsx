import { safeNext } from "@/lib/safeNext";
import Link from "next/link";
import { LoginForm } from "./LoginForm";
import { isPhoneAuthDisabled } from "@/lib/auth/session";
import { SupportContact } from "@/components/SupportContact";

export const dynamic = "force-dynamic";

const STATUS_NOTICE: Record<string, string> = {
  inactive: "حسابك غير مفعّل حاليًا: إما لم تُقبل عضويتك، أو أُغلق الحساب. تواصل مع الإدارة لمعرفة السبب.",
  deleted: "استلمنا طلب حذف حسابك وأخفيناه من البحث. ستكمل الإدارة الحذف قريبًا.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; next?: string }>;
}) {
  const { status, next } = await searchParams;
  const back = safeNext(next);
  const notice = STATUS_NOTICE[status ?? ""];
  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="mb-2 text-2xl font-bold">تسجيل الدخول</h1>
      <p className="mb-6 text-foreground/70">
        أدخل رقم هاتفك المسجّل، وسيتم إرسال رمز التحقق في رسالة نصية (SMS).
      </p>
      {isPhoneAuthDisabled() && (
        <section className="mb-4 rounded border border-warn-line bg-warn-bg p-4 text-sm">
          <p>تسجيل الدخول قيد الإعداد حاليًا. سيُفعّل قريبًا.</p>
        </section>
      )}
      {notice && (
        <p role="status" className="mb-4 rounded border border-warn-line bg-warn-bg p-4 text-sm">
          {notice}
        </p>
      )}
      {/* Sent here from another page (a link, or a session that ran out): say why. */}
      {!notice && next && (
        <p role="status" className="mb-4 rounded border border-info-line bg-info-bg p-4 text-sm text-info">
          {back ? "هذه الصفحة تحتاج إلى تسجيل الدخول. بعد الدخول نعيدك إليها." : "هذه الصفحة تحتاج إلى تسجيل الدخول. أدخل رقم هاتفك للمتابعة."}
        </p>
      )}
      <LoginForm next={back} />
      <SupportContact />
      {/* The installed app has no address bar, so an admin could not reach /login/dev. It
          is no secret (a password, a second factor and a rate limit guard it); it is not promoted. */}
      <p className="mt-6 text-center text-sm text-foreground/70">
        <Link href={back ? `/login/dev?next=${encodeURIComponent(back)}` : "/login/dev"} className="underline">
          دخول المشرفين بالبريد وكلمة المرور
        </Link>
      </p>
    </main>
  );
}
