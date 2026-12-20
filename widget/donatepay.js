const dptoken = params.get("dpToken")
const dpid = params.get("dpId")
let centrifugeDP
let dpSubscribed = false

async function getDPToken() {
    let res = await fetch('https://donatepay.ru/api/v2/socket/token', {
        method: 'post',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            "access_token": dptoken
        })
    })
    return (await res.json()).token
}


async function refreshDPToken() {
    let token = await getDPToken()
    if (!token) { throw new Error("пустой ответ") }
    return token
}


// CORS аааааааааааааааааа
// async function getDPid() {
// 	let res = await fetch('https://donatepay.ru/api/v1/user?access_token='+dptoken, {
// 		method: 'get',
// 		headers: {
// 			'Content-Type': 'application/json',
// 		}
// 	})
// 	return (await res.json()).data.id
// }


async function startDP() {
    let token
    try {
        console.log("DP: запрашиваю токен")
        token = await refreshDPToken()
        console.log("DP: токен получен")
    } catch (e) {
        console.log("DP: не удалось получить токен, повтор через 10с", e)
        setTimeout(startDP, 10000)
        return
    }
    // let id = await getDPid()
    centrifugeDP.setToken(token)
    // const nickname = data.nickname

    setInterval(() => {
        console.log("DP: плановое обновление токена")
        refreshDPToken()
            .then(token => {
                centrifugeDP.setToken(token)
                console.log("DP: токен обновлён")
            })
            .catch(e => console.log("DP: не удалось обновить токен", e.message))
    }, 30 * 60 * 1000)

    centrifugeDP.on('disconnect', (e) => {
        console.log("DP: отключён | причина:", e.reason, "| переподключение:", e.reconnect)
        if (!e.reconnect) {
            dpSubscribed = false
            centrifugeDP.connect()
        }
    })

    centrifugeDP.on('subscribe', (e) => {
        console.log("DP: подписка подтверждена сервером")
    })

    centrifugeDP.on('connect', (e) => {
        if (!dpSubscribed) {
            dpSubscribed = true
            centrifugeDP.subscribe("$public:" + dpid, function (message) {
                donate(message.data.notification.vars.sum, "DonatePay")
            })
        }
        console.log("DP: подключено, подписка на донаты активна")
    })

    if (!centrifugeDP.isConnected()) {
        centrifugeDP.connect()
    }
}


if (dptoken && !centrifugeDP) {
    centrifugeDP = new Centrifuge('wss://centrifugo.donatepay.ru:43002/connection/websocket', {
        subscribeEndpoint: 'https://donatepay.ru/api/v2/socket/token',
        subscribeParams: {
            access_token: dptoken
        },
        disableWithCredentials: true,
        onRefresh: (ctx, cb) => {
            console.log("DP: обновляю токен соединения")
            refreshDPToken()
                .then(token => {
                    console.log("DP: токен соединения обновлён")
                    cb({ status: 200, data: { token } })
                })
                .catch(e => {
                    console.log("DP: обновить токен не удалось, повторю", e.message)
                    cb({ status: 500, data: null })
                })
        }
    })
}


if (dptoken && !centrifugeDP.isConnected()) {
    startDP()
}
