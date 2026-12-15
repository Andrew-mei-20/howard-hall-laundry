
let latestData: unknown = null;
let lastRequestTime = 0;

export default async function fetchWashers (){

    if(Date.now() - lastRequestTime >= (1000 * 300)){
        if (process.env.WASHER_API_URL != null) {
            const response = await fetch(process.env.WASHER_API_URL);
            if(response.ok){
                const data = await response.json();

                latestData = data;
                lastRequestTime = Date.now();
            }
        }
    }
    return latestData;
}

