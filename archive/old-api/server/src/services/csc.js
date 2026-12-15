export const rooms = [
  { name: 'Washers', type: 'washer', id: '31e7a700-d31a-4543-8be8-089f2b9302a8' },
  { name: 'Dryers', type: 'dryer', id: '8e6bbe77-24ac-49dc-99e9-2e4cb119ba0b' },
];

export async function fetchRoom(room, fetchImpl = fetch) {
  const response = await fetchImpl(`https://mycscgo.com/api/v3/machine/info/${room.id}`, {
    headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`${room.name}: HTTP ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data?.machines) || data.machines.some(machine =>
    !machine || typeof machine !== 'object' || Array.isArray(machine)
  )) throw new Error(`${room.name}: unexpected machine response`);
  return data;
}
