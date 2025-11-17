const wppconnect = require("@wppconnect-team/wppconnect");
const fs = require("fs");
const path = require("path");

const { isOwner } = require("./lib/check");

const comandos = new Map();
const aliasMap = new Map();

const owners = ["5492645632228", "5492644505529", "124202015285473"];

const comandoDir = path.resolve(__dirname, "comandos");

function getAllCommandFiles(dirPath, fileList = []) {
  const files = fs.readdirSync(dirPath);

  files.forEach((file) => {
    const filePath = path.join(dirPath, file);
    if (fs.statSync(filePath).isDirectory()) {
      getAllCommandFiles(filePath, fileList);
    } else if (file.endsWith(".js")) {
      fileList.push(filePath);
    }
  });

  return fileList;
}

const allCommandFiles = getAllCommandFiles(comandoDir);
allCommandFiles.forEach((filePath) => {
  try {
    const comando = require(filePath);
    const nombreBase = path.basename(filePath, ".js");

    if (typeof comando.run === "function") {
      comandos.set(nombreBase, comando.run);
      const aliases = comando.alias || [nombreBase];
      for (const a of aliases) {
        aliasMap.set(a.toLowerCase(), nombreBase);
      }
    }
  } catch (error) {
    console.error(`❌ Error al cargar el comando ${filePath}:`, error);
  }
});

function reloadCommands() {
  comandos.clear();
  aliasMap.clear();
  let log = [];

  const allCommandFiles = getAllCommandFiles(comandoDir);

  allCommandFiles.forEach((filePath) => {
    const nombreBase = path.basename(filePath, ".js");
    try {
      delete require.cache[require.resolve(filePath)];
      const comando = require(filePath);

      if (typeof comando.run === "function") {
        comandos.set(nombreBase, comando.run);
        const aliases = comando.alias || [nombreBase];
        for (const a of aliases) {
          aliasMap.set(a.toLowerCase(), nombreBase);
        }
      } else {
        log.push(`⚠️ ${nombreBase} no tiene función 'run'`);
      }
    } catch (error) {
      console.error(`❌ Error recargando ${nombreBase}:`, error);
      log.push(`❌ ${nombreBase}`);
    }
  });

  return `🔄 Recarga completada:\n` + log.join("\n");
}

wppconnect
  .create({
    session: "mi-bot",
    catchQR: (base64Qrimg, asciiQR, attempts, urlCode) => {
      console.log("🔒 Escaneá este QR para iniciar sesión:\n");
      console.log(asciiQR);
    },
    statusFind: (statusSession, session) => {
      console.log(`🟢 Estado de la sesión '${session}': ${statusSession}`);
    },
    headless: true,
    devtools: false,
    logQR: true,
    disableWelcome: true,
    tokenStore: "file",
    folderNameToken: "tokens",
    autoClose: 300000,
    browserArgs: [
      "--no-sandbox",
    ]
  })
  .then((client) => startBot(client))
  .catch((error) => console.error("❌ Error al iniciar el bot:", error));

//INICIO DEL BOT

function startBot(client) {
  console.log("✅ Bot listo y sesión activa");

  client.onMessage(async (message) => {
    if (!message.body) return;

    const prefix = ".";

    // COMANDOS SIN PREFIJO //
    const comandosSinPrefijo = message.body.toLowerCase();

    //Una palabra exacta
    const withPrefijo = comandosSinPrefijo.startsWith(".");
    switch (comandosSinPrefijo && !withPrefijo) {
      case "gracias": {
        await client.sendText(message.from, "De nada, para eso estoy 😉", {
          quotedMsg: message.id,
        });
        break;
      }
    }

    //Que incluya la palabra
    const regexMogolico = /\b(\.m|mogolico|mogo)\b/;
    if (regexMogolico.test(comandosSinPrefijo) && !withPrefijo) {
      const fakeMessage = { ...message };
      fakeMessage.body = `.m`;
      let args = [];
      const fakeInputCmd = aliasMap.get("m");
      await comandos.get(fakeInputCmd)(client, fakeMessage, args);
      return;
    }
    // COMANDOS SIN PREFIJO //

    // POSIBLE COMANDO CON VIDEO O IMAGEN //
    if (
      message.body.startsWith(prefix) ||
      message.type === "image" ||
      message.type === "video"
    ) {
      let args = [];
      if (message.caption?.startsWith(prefix)) {
        args = message.caption.slice(prefix.length).trim().split(/ +/);
      } else if (message.body.startsWith(prefix)) {
        args = message.body.slice(prefix.length).trim().split(/ +/);
      }
      if (args.length === 0) return;
      // POSIBLE COMANDO CON VIDEO O IMAGEN //

      // EJECUCION DE COMANDOS CON PREFIJO //
      const inputCmd = args.shift().toLowerCase();
      const comandoReal = aliasMap.get(inputCmd);

      console.log(
        `De: ${message.notifyName}\nComando: ${
          message.caption || message.body
        }\n`
      );

      //Comando reload
      if (inputCmd === "reload") {
        const senderNumber = message.sender.id.split("@")[0];
        if (!isOwner(senderNumber)) {
          return await client.sendText(
            message.from,
            "⛔ No estás autorizado para usar este comando."
          );
        }
        const msg = reloadCommands();
        await client.sendText(message.from, msg);
        return;
      }

      //Ejecucion de un comando
      if (comandoReal && comandos.has(comandoReal)) {
        await comandos.get(comandoReal)(client, message, args);
        return;
      }

      //Posible comando gametag
      const gameTagDir = path.resolve(__dirname, "HostMedia", "GameTag");
      const possibleFile = path.join(gameTagDir, `${inputCmd}.json`);
      if (fs.existsSync(possibleFile)) {
        const fakeMessage = { ...message };
        fakeMessage.body = `.p tag ${inputCmd}`;
        const fakeInputCmd = aliasMap.get("p");
        await comandos.get(fakeInputCmd)(client, fakeMessage, args);
        return;
      }

      //Comando desconocido
      await client.sendText(
        message.from,
        "Comando no reconocido. Usa *.help* para los comandos",
        {
          quotedMsg: message.id,
        }
      );
      // EJECUCION DE COMANDOS CON PREFIJO //
    }
  });
}
