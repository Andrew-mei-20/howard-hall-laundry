import express from "express";
import fetchWashers from './services/poller.ts';

const app = express();
const PORT = 3000; //could change

app.listen(PORT, () => {
    console.log(`server started on port: ${PORT}`)
}
);



app.get("/status", (req, res) => {
    res.json({status: "server is running", code: 200});
});



fetchWashers();