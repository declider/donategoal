const jwt = params.get("seToken")

function connectSE() {
    const se = io('https://realtime.streamelements.com', {
        transports: ['websocket']
    })

    se.on('connect', onConnect)

    se.on('disconnect', (reason) => {
        console.log("StreamElements: отключено |", reason)
    })

    se.on('connect_error', (e) => {
        console.log("StreamElements: ошибка подключения |", e.message)
    })

    se.on('unauthorized', (e) => {
        console.log("StreamElements: не авторизовано |", e.message)
    })

    se.on('event', (data) => {
        if (data.type != "tip") { return }
        if (data.data.currency != "RUB") { return }
        donate(data.data.amount, "StreamElements")
    })

    se.on('event:test', (data) => {
        if (data.type != "tip") { return }
        if (data.data.currency != "RUB") { return }
        donate(data.data.amount, "StreamElements")
    })

    function onConnect() {
        se.emit('authenticate', { method: 'jwt', token: jwt })
        console.log("StreamElements: подключено")
    }
}

if (jwt) {
    connectSE()
}
