import express from "express";
import { createProvider } from "./services/provider.ts";
import { groupMachines } from "./services/availability.ts";

const app = express();
const PORT = Number(process.env.PORT ?? 3000);
const provider = createProvider(process.env);

app.get("/status", (req, res) => {
    res.json({ status: "server is running", code: 200 });
});

for (const type of ["washer", "dryer"] as const) {
    app.get(`/${type}s`, async (req, res) => {
        res.set("X-Data-Source", provider.source);
        res.set("Cache-Control", "no-store");
        try {
            const data = await provider.getMachines(type);
            const result = req.query.view === "grouped" ? groupMachines(data.machines) : data;
            res.status(200).json(result);
        } catch (error) {
            console.error(error);
            res.status(503).json({ error: `unable to retrieve ${type} data` });
        }
    });
}

export const server = app.listen(PORT, () => {
    const address = server.address();
    const port = address && typeof address === "object" ? address.port : PORT;
    console.log(`server started on port: ${port} (data source: ${provider.source})`);
});

provider.getMachines("washer").catch(error => {
    console.error(error);
});
