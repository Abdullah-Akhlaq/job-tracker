import { Suspense } from "react";
import { connection } from "next/server";
import { Board } from "@/components/Board";
import { isDemo } from "@/lib/ai";
import { getCv, listApplications } from "@/lib/db";

export default function Home() {
  return (
    <Suspense fallback={<p className="p-8">Loading your applications…</p>}>
      <Tracker />
    </Suspense>
  );
}

async function Tracker() {
  await connection(); // read the database per request, not at build time
  return <Board initialApps={listApplications()} initialCv={getCv()} demo={isDemo()} />;
}
