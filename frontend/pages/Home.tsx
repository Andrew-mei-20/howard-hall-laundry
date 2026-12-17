import { useEffect, useState } from "react";
import type { Machine, RoomResponse } from "../../server/src/schemas/laundry";
import "./Home.css";

async function loadGroup(group: "washers" | "dryers", signal: AbortSignal) {
  const response = await fetch(`/api/${group}`, { signal });
  if (!response.ok) throw new Error("Unable to load machine data");
  const data: RoomResponse = await response.json();
  return {
    machines: data.machines,
    simulated: response.headers.get("X-Data-Source") === "mock"
  };
}

function machineStatus(machine: Machine) {
  if (machine.notAvailableReason === "offline") return "Offline";
  if (machine.available === true) return "Available";
  if (machine.notAvailableReason !== "in-use") return "Unavailable";
  return machine.timeRemaining ? `${machine.timeRemaining} min` : "In use";
}

function MachineGroup({ title, machines }: { title: string; machines: Machine[] }) {
  const available = machines.filter(machine => machine.available === true).length;
  return (
    <section>
      <h2>{title} <span>{available} of {machines.length} available</span></h2>
      <ul>
        {machines.map(machine => (
          <li key={machine.stickerNumber} className={machine.available === true ? "available" : ""}>
            <strong>#{machine.stickerNumber}</strong>
            {machineStatus(machine)}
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
            <MachineGroup title="Washers" machines={room.washers.machines} />
            <MachineGroup title="Dryers" machines={room.dryers.machines} />
          </>
        ) : <p>Loading availability…</p>}
    </main>
  );
}
