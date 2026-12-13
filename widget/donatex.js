const dxtoken = params.get("dxToken")

let dxGeneration = 0

async function startDX() {
    const gen = ++dxGeneration
    let url = `https://donatex.gg/api/public-donations-hub?access_token=${encodeURIComponent(dxtoken)}`
    let connection = new signalR.HubConnectionBuilder()
        .withUrl(url)
        .withAutomaticReconnect()
        // .configureLogging(LogLevel.Information)
        .build();

    connection.on('DonationCreated', (donation) => {
        donate(donation.amountInRub, "DonateX")
    })

    connection.onreconnecting(() => {
        console.log("DonateX: связь потеряна, переподключаюсь")
    })

    connection.onreconnected(() => {
        console.log("DonateX: переподключено")
    })

    connection.onclose(() => {
        if (gen !== dxGeneration) { return }
        console.log("DonateX: соединение закрыто, перезапуск через 10с")
        setTimeout(startDX, 10000)
    })

    try {
        console.log("DonateX: подключаюсь")
        await connection.start()
        console.log("DonateX: подключено")
    } catch (e) {
        // при ошибке первого подключения withAutomaticReconnect уже не спасает
        console.log("DonateX: не удалось подключиться, повтор через 10с", e)
        setTimeout(startDX, 10000)
    }
}

if (dxtoken) {
    startDX()
}
