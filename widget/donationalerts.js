const datoken = params.get("daToken")

let centrifugeDA
let daSubscribed = false

async function getDAData() {
    // CORS аааааааааааааааааа
    let url = 'https://declider.helioho.st/api/da_data?access_token=' + datoken
    let res = await fetch(url, {
        method: 'get',
        headers: {
            'Content-Type': 'application/json'
        }
    })
    return (await res.json())
}


async function refreshDAToken() {
    let token = (await getDAData()).data?.socket_connection_token
    if (!token) { throw new Error("пустой ответ") }
    return token
}


async function startDA() {
    let da_data
    try {
        console.log("DA: запрашиваю данные подключения")
        da_data = await getDAData()
        if (!da_data || !da_data.data) { throw new Error("пустой ответ") }
    } catch (e) {
        // прокси/CDN мог лечь — без повтора донаты не придут до перезапуска OBS
        console.log("DA: не удалось получить данные, повтор через 10с", e)
        setTimeout(startDA, 10000)
        return
    }
    centrifugeDA.setToken(da_data.data.socket_connection_token)
    console.log("DA: токен соединения получен")

    setInterval(() => {
        console.log("DA: плановое обновление токена")
        refreshDAToken()
            .then(token => {
                centrifugeDA.setToken(token)
                console.log("DA: токен обновлён")
            })
            .catch(e => console.log("DA: не удалось обновить токен", e.message))
    }, 30 * 60 * 1000)

    centrifugeDA.on('disconnect', (e) => {
        console.log("DA: отключён | причина:", e.reason, "| переподключение:", e.reconnect)
        if (!e.reconnect) {
            daSubscribed = false
            centrifugeDA.connect()
        }
    })

    centrifugeDA.on('subscribe', (e) => {
        console.log("DA: подписка подтверждена сервером")
    })

    centrifugeDA.on('connect', (e) => {
        if (!daSubscribed) {
            daSubscribed = true
            centrifugeDA.subscribe('$alerts:donation_' + da_data.data.id, message => {
                donate(message.data.amount_in_user_currency, "DonationAlerts")
            })
        }
        console.log("DA: подключено, подписка на донаты активна")
    })

    if (!centrifugeDA.isConnected()) {
        centrifugeDA.connect()
    }
}

if (datoken && !centrifugeDA) {
    centrifugeDA = new Centrifuge('wss://centrifugo.donationalerts.com/connection/websocket', {
        websocket: WebSocket,
        subscribeEndpoint: 'https://www.donationalerts.com/api/v1/centrifuge/subscribe',
        subscribeHeaders: {
            'Authorization': `Bearer ` + datoken
        },
        onRefresh: (ctx, cb) => {
            console.log("DA: обновляю токен соединения")
            refreshDAToken()
                .then(token => {
                    console.log("DA: токен соединения обновлён")
                    cb({ status: 200, data: { token } })
                })
                .catch(e => {
                    console.log("DA: обновить токен не удалось, повторю", e.message)
                    cb({ status: 500, data: null })
                })
        }
    })
}


if (datoken && !centrifugeDA.isConnected()) {
    startDA()
}
