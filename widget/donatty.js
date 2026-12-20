const dttRef = params.get("dttRef")
const dttToken = params.get("dttToken")
let dttEventSource


async function getDTTData() {
    let url = "https://api-012.donatty.com/auth/tokens/" + dttToken
    let res = await fetch(url, {
        method: 'get',
        headers: {
            'Content-Type': 'application/json',
        }
    })
    return (await res.json())
}


async function startDTT() {
    let dttData
    try {
        console.log("Donatty: запрашиваю данные подключения")
        dttData = await getDTTData()
        if (!dttData || !dttData.response || !dttData.response.accessToken) { throw new Error("пустой ответ") }
    } catch (e) {
        console.log("Donatty: не удалось получить данные, повтор через 10с", e)
        setTimeout(startDTT, 10000)
        return
    }
    let dttJWT = dttData.response.accessToken

    const url = `https://api-013.donatty.com/widgets/${dttRef}/sse?zoneOffset=-180&jwt=${dttJWT}`

    if (dttEventSource) { dttEventSource.close() }
    dttEventSource = new EventSource(url)

    dttEventSource.onmessage = function (event) {
        try {
            let data = JSON.parse(event.data)
            let currency = data.data.events[0].event.data.currency
            if (currency == "RUB") {
                let amount = data.data.events[0].event.data.amount
                donate(amount, "Donatty")
            } else {
                console.log("Donatty: донат в", currency, "пропущен (не RUB)")
            }
        } catch { }
    }

    dttEventSource.onerror = function (e) {
        console.log("Donatty: соединение потеряно, переподключаюсь")
        dttEventSource.close()
        setTimeout(function () {
            startDTT()
        }, 5000)
    }

    console.log("Donatty: подключено")
}


if (dttToken && dttRef) {
    startDTT()
    setInterval(() => {
        console.log("Donatty: плановый перезапуск соединения")
        // EventSource может быть ещё не создан, если предыдущая попытка упала
        if (dttEventSource) { dttEventSource.close() }
        startDTT()
    }, 30 * 60 * 1000)
}
