import { StatusBadge } from "@clarisse/ui";
import styles from "./ui.module.css";

/**
 * admin トップページ（React）。編集元(MariaDB) の死活とオーサリングへの導線を出す。
 * @param props.dbOk - MariaDB へ到達できたなら `true`。
 * @returns トップページの React 要素。
 */
export function StatusPage({ dbOk }: { dbOk: boolean }) {
  return (
    <>
      <h1>Admin</h1>
      <div className={styles.statusRow}>
        <StatusBadge ok={dbOk} label={`MariaDB · ${dbOk ? "connected" : "unreachable"}`} />
      </div>
      <p className={styles.meta}>
        編集元（MariaDB）の死活。詳細は <code>/health</code>。
      </p>
      <div className={styles.homeActions}>
        <a className="btn btn--ember" href="/issues">
          Issues を編集
        </a>
      </div>
    </>
  );
}
