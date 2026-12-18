import { useEffect, useState } from "react";
import type { Machine, MachineGroups } from "../../server/src/schemas/laundry";
import "./Home.css";

async function loadGroup(group: "washers" | "dryers", signal: AbortSignal) {
  const response = await fetch(`/api/${group}?view=grouped`, { signal });
  if (!response.ok) throw new Error("Unable to load machine data");
  const groups: MachineGroups = await response.json();
  return {
    groups,
    simulated: response.headers.get("X-Data-Source") === "mock"
  };
}

function machineStatus(machine: Machine, group: keyof MachineGroups) {
  switch (group) {
    case "available": return "Available";
    case "potentiallyAvailable": return "Potentially available";
    case "inUse": return `${machine.timeRemaining} min`;
    case "unverified":
      if (machine.notAvailableReason === "offline" || machine.mode === "offline") return "Offline";
      if (machine.inService === false) return "Out of service";
      if (machine.notAvailableReason === "has-error" || machine.mode === "has-error") return "Error";
      return "Unknown";
  }
}

export function MachineGroup({ title, groups }: { title: string; groups: MachineGroups }) {
  const categories = ["available", "potentiallyAvailable", "inUse", "unverified"] as const;
  const machines = categories.flatMap(group => groups[group].map(machine => ({ group, machine })));
  machines.sort((a, b) => a.machine.stickerNumber - b.machine.stickerNumber);
  return (
    <section>
      <h2>{title} <span>{groups.available.length} of {machines.length} reported available</span></h2>
      {groups.potentiallyAvailable.length > 0 && (
        <p>{groups.potentiallyAvailable.length} potentially available. Machines showing zero minutes may still be occupied.</p>
      )}
      <ul>
        {machines.map(({ machine, group }) => (
          <li key={machine.stickerNumber} className={group}>
            <strong>#{machine.stickerNumber}</strong>
            {machineStatus(machine, group)}
          </li>
        ))}
      </ul>
    </section>
  );
}

type Group = Awaited<ReturnType<typeof loadGroup>>;

export default function Home() {
  const [room, setRoom] = useState<{ washers: Group; dryers: Group }>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let timer: number;

    async function refresh() {
      try {
        const [washers, dryers] = await Promise.all([
          loadGroup("washers", controller.signal),
          loadGroup("dryers", controller.signal)
        ]);
        setRoom({ washers, dryers });
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(refresh, 60_000);
      }
    }
    refresh();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <main>
      <h1>
        Laundry room
        {(room?.washers.simulated || room?.dryers.simulated) && <small>Simulated data</small>}
      </h1>
      {failed ? <p role="alert">Unable to refresh availability. Retrying in a minute.</p>
        : room ? (
          <>
            <MachineGroup title="Washers" groups={room.washers.groups} />
            <MachineGroup title="Dryers" groups={room.dryers.groups} />
          </>
        ) : <p>Loading availability…</p>}
    </main>
  );
}
