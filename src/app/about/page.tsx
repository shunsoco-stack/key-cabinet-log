import type { Metadata } from "next";
import { Icon } from "@/components/icon";
import { AppLink, PageHeading } from "@/components/ui";

export const metadata: Metadata = { title: "このデモについて" };

export default function AboutPage() {
  return (
    <>
      <PageHeading
        title="このデモについて"
        description="小さな事業所の受付・総務向けの貸出返却ボードです。"
      />
      <div className="info-stack">
        <section className="surface content-card">
          <Icon name="cabinet" />
          <h2>鍵・入館カードの所在を確認</h2>
          <p>
            通用口や書庫などの鍵、入館カード、マスターキーを扱います。受付で貸出・返却を記録し、貸出先や返却期限をボードで確認できます。
          </p>
        </section>
        <section className="surface content-card">
          <Icon name="archive" />
          <h2>データの保存先</h2>
          <p>
            貸出・返却の記録と鍵マスタは、使用中のブラウザの localStorage（<code>kcl:v1</code>
            ）に保存されます。端末やブラウザを移るときは、バックアップ画面で JSON
            を書き出してください。
          </p>
          <AppLink href="/backup" className="text-link">
            バックアップへ <Icon name="arrow" />
          </AppLink>
        </section>
        <section className="surface content-card">
          <Icon name="info" />
          <h2>デモデータと作者</h2>
          <p>
            デモ用の架空データです。「（架空）西口オフィス」の鍵や人物は、貸出状況を試すためのサンプルです。
          </p>
          <p className="author-line">作者　きんじょー</p>
        </section>
      </div>
    </>
  );
}
