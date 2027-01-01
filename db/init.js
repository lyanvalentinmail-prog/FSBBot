const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '..', 'data', 'fsbbot.db');

// Asegurar directorio data
if (!fs.existsSync(path.join(__dirname, '..', 'data'))) {
  fs.mkdirSync(path.join(__dirname, '..', 'data'), { recursive: true });
}

const db = new Database(DB_PATH);

// Configurar PRAGMA para mejor rendimiento
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('foreign_keys = ON');

// Crear tablas
db.exec(`
  -- Usuarios
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    phone TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    is_admin INTEGER DEFAULT 0
  );

  -- Bots (subbots) creados por usuarios
  CREATE TABLE IF NOT EXISTS bots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    phone TEXT NOT NULL,
    name TEXT DEFAULT 'FSBBot',
    currency TEXT DEFAULT 'coins',
    prefix TEXT DEFAULT '.',
    greeting TEXT DEFAULT '¡Hola! Soy {name}, tu bot de WhatsApp.',
    status TEXT DEFAULT 'active',
    is_public INTEGER DEFAULT 0,
    is_premium INTEGER DEFAULT 0,
    premium_expires DATETIME,
    cover_image TEXT,
    commands_used INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_active DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  -- Grupos donde hay bots funcionando
  CREATE TABLE IF NOT EXISTS groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bot_id INTEGER,
    name TEXT NOT NULL,
    invite_code TEXT UNIQUE,
    invite_link TEXT,
    member_count INTEGER DEFAULT 0,
    is_premium INTEGER DEFAULT 0,
    is_official INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (bot_id) REFERENCES bots(id) ON DELETE SET NULL
  );

  -- Comandos registrados en el sistema
  CREATE TABLE IF NOT EXISTS commands (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    requires_group INTEGER DEFAULT 0,
    requires_admin INTEGER DEFAULT 0,
    requires_premium INTEGER DEFAULT 0,
    UNIQUE(category, name)
  );

  -- Logs de comandos usados (para métricas)
  CREATE TABLE IF NOT EXISTS command_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bot_id INTEGER,
    command_id INTEGER,
    user_phone TEXT,
    group_id INTEGER,
    executed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (bot_id) REFERENCES bots(id) ON DELETE SET NULL,
    FOREIGN KEY (command_id) REFERENCES commands(id) ON DELETE SET NULL
  );

  -- Sesiones de usuario
  CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token_hash TEXT NOT NULL,
    expires_at DATETIME NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  -- Estadísticas generales del sistema
  CREATE TABLE IF NOT EXISTS system_stats (
    key TEXT PRIMARY KEY,
    value TEXT,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Índices para queries rápidas
  CREATE INDEX IF NOT EXISTS idx_bots_user_id ON bots(user_id);
  CREATE INDEX IF NOT EXISTS idx_bots_status ON bots(status);
  CREATE INDEX IF NOT EXISTS idx_groups_bot_id ON groups(bot_id);
  CREATE INDEX IF NOT EXISTS idx_command_logs_bot_id ON command_logs(bot_id);
  CREATE INDEX IF NOT EXISTS idx_command_logs_executed_at ON command_logs(executed_at);
  CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
`);

// Sembrar comandos del sistema si no existen
const commandsCount = db.prepare('SELECT COUNT(*) as count FROM commands').get();
if (commandsCount.count === 0) {
  seedCommands(db);
}

function seedCommands(db) {
  const insertCmd = db.prepare(`
    INSERT INTO commands (category, name, description, requires_group, requires_admin, requires_premium)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const commands = [
    // Juegos
    ['juegos', 'ttt', '3 en raya', 0, 0, 0],
    ['juegos', 'c4', 'Conecta 4', 0, 0, 0],
    ['juegos', 'duelo', 'Duelo por turnos con apuesta', 1, 0, 0],
    ['juegos', 'ahorcado', 'Ahorcado para todo el grupo', 1, 0, 0],
    ['juegos', 'damas', 'Damas con tablero de madera', 1, 0, 0],
    ['juegos', 'naval', 'Batalla naval', 1, 0, 0],
    ['juegos', 'adivina', 'Adivina el número', 0, 0, 0],
    ['juegos', 'wordle', 'La palabra del día', 0, 0, 0],
    ['juegos', 'impostor', 'Encuentra al impostor', 1, 0, 0],
    ['juegos', 'uno', 'Uno de 2 a 8 personas', 1, 0, 0],
    ['juegos', 'mafia', 'Mafia de 4 a 15 personas', 1, 0, 0],
    ['juegos', 'trivia', 'Trivia con puntos', 1, 0, 0],
    ['juegos', 'mates', 'Carrera de cálculo mental', 0, 0, 0],
    ['juegos', 'anagrama', 'Ordena las letras', 0, 0, 0],
    ['juegos', 'completa', 'Completa la palabra', 0, 0, 0],
    ['juegos', 'distinto', 'Encuentra el distinto', 0, 0, 0],
    ['juegos', 'adivinapj', 'Adivina el personaje de anime', 0, 0, 0],
    ['juegos', 'mayormenor', 'Mayor o menor', 0, 0, 0],
    ['juegos', 'aceptar', 'Acepta un reto', 0, 0, 0],
    ['juegos', 'rendirse', 'Abandona la partida', 0, 0, 0],
    // Minijuegos
    ['minijuegos', 'trivia', 'Pregunta de trivia', 0, 0, 0],
    ['minijuegos', 'respuesta', 'Responde a tu trivia', 0, 0, 0],
    ['minijuegos', 'ppt', 'Piedra papel o tijera', 0, 0, 0],
    ['minijuegos', 'jugada', 'Juega escribiendo', 0, 0, 0],
    ['minijuegos', 'bot', 'Chat con el Bot', 0, 0, 0],
    // Torre
    ['torre', 'torre', 'La Torre RPG 3D', 0, 0, 0],
    // Arcade
    ['arcade', 'arcade', 'Bazar Neón menú', 1, 0, 0],
    ['arcade', 'carrera', 'Turbina GT carreras', 1, 0, 0],
    ['arcade', 'ritmo', 'Órbita Beat ritmo', 1, 0, 0],
    ['arcade', 'rebote', 'Rebote Zero', 1, 0, 0],
    ['arcade', 'prisma', 'Prisma Lab puzle', 1, 0, 0],
    ['arcade', 'aterriza', 'Gravimuelle aterriza', 1, 0, 0],
    ['arcade', 'premio', 'Cobra la partida', 1, 0, 0],
    // Cartas anime
    ['cartas', 'arena', 'Arena web del grupo', 1, 0, 0],
    ['cartas', 'aldea', 'Aldea AFK', 1, 0, 0],
    ['cartas', 'cosechar', 'Cobra recados', 1, 0, 0],
    ['cartas', 'personajes', 'Lista personajes', 1, 0, 0],
    ['cartas', 'subasta', 'Subasta 10 minutos', 1, 0, 0],
    // Dinero rápido
    ['dinero', 'trabajar', 'Trabajo honrado', 1, 0, 0],
    ['dinero', 'crimen', 'Golpes', 0, 0, 0],
    ['dinero', 'prostituirse', 'Clientes raros', 0, 0, 0],
    ['dinero', 'robar', 'Roba a quien pase', 1, 0, 0],
    ['dinero', 'mendigar', 'Pide monedas', 0, 0, 0],
    ['dinero', 'cazar', 'Sal de caza', 0, 0, 0],
    ['dinero', 'minar', 'Baja a la mina', 0, 0, 0],
    ['dinero', 'hackear', 'Todo o nada', 0, 0, 0],
    ['dinero', 'streamear', 'Haz un directo', 0, 0, 0],
    ['dinero', 'pescar', 'Lanza la caña', 0, 0, 0],
    ['dinero', 'aventura', 'Explora', 0, 0, 0],
    ['dinero', 'apostar', 'Cara o cruz', 0, 0, 0],
    ['dinero', 'diario', 'Premio diario', 0, 0, 0],
    ['dinero', 'economia', 'Tu cartera', 0, 0, 0],
    // Perfil y objetos
    ['perfil', 'perfil', 'Tu tarjeta de jugador', 0, 0, 0],
    ['perfil', 'top', 'Los mejores del grupo', 0, 0, 0],
    ['perfil', 'ranking', 'Ranking de XP', 1, 0, 0],
    ['perfil', 'tienda', 'Tienda de objetos', 0, 0, 0],
    ['perfil', 'comprar', 'Compra un objeto', 0, 0, 0],
    ['perfil', 'usar', 'Usa un objeto', 0, 0, 0],
    ['perfil', 'inventario', 'Tus objetos', 0, 0, 0],
    ['perfil', 'transferir', 'Envía créditos', 1, 0, 0],
    ['perfil', 'editarperfil', 'Personaliza tu tarjeta', 0, 0, 0],
    ['perfil', 'setbio', 'Tu biografía', 0, 0, 0],
    ['perfil', 'setcolor', 'Color de tu tarjeta', 0, 0, 0],
    ['perfil', 'setfondo', 'Fondo de tu tarjeta', 0, 0, 0],
    // Ciudad
    ['ciudad', 'ciudad', 'Mapa interactivo', 1, 0, 0],
    ['ciudad', 'contrato', 'Misión cooperativa', 1, 0, 0],
    // Banco
    ['banco', 'banco', 'Tu cartera y bóveda', 1, 0, 0],
    ['banco', 'depositar', 'Guarda en bóveda', 1, 0, 0],
    ['banco', 'retirar', 'Saca de bóveda', 1, 0, 0],
    ['banco', 'mercado', 'Pociones y espadas', 1, 0, 0],
    ['banco', 'vender', 'Vende un lote', 1, 0, 0],
    ['banco', 'oferta', 'Detalle de oferta', 1, 0, 0],
    ['banco', 'compraroferta', 'Compra oferta', 1, 0, 0],
    ['banco', 'cancelaroferta', 'Retira oferta', 1, 0, 0],
    ['banco', 'registro', 'Tus movimientos', 1, 0, 0],
    // Robos
    ['robos', 'riesgo', 'Entra en los robos', 1, 0, 0],
    ['robos', 'robar', 'Intenta robar', 1, 0, 0],
    ['robos', 'blindaje', 'Protégete 12h', 1, 0, 0],
    ['robos', 'defensa', 'Tu blindaje', 0, 0, 0],
    ['robos', 'policia', 'Patrullas', 0, 0, 0],
    ['robos', 'patrullar', 'Patrulla 20min', 0, 0, 0],
    ['robos', 'casos', 'Investigaciones', 0, 0, 0],
    ['robos', 'investigar', 'Investiga un caso', 0, 0, 0],
    ['robos', 'botin', 'Cobra botín', 0, 0, 0],
    // Casino
    ['casino', 'ruleta', 'Apuesta en la ruleta', 1, 0, 0],
    ['casino', 'blackjack', 'Juega al blackjack', 0, 0, 0],
    ['casino', 'bj', 'Pide carta', 0, 0, 0],
    ['casino', 'bote', 'Bote del grupo', 0, 0, 0],
    ['casino', 'entrarbote', 'Compra boleto', 1, 0, 0],
    ['casino', 'verificarbote', 'Comprueba sorteo', 0, 0, 0],
    // Gacha
    ['gacha', 'rw', 'Saca personaje al azar', 1, 0, 0],
    ['gacha', 'c', 'Reclama personaje', 1, 0, 0],
    ['gacha', 'coleccion', 'Tu harem', 1, 0, 0],
    ['gacha', 'carta', 'Ficha personaje', 1, 0, 0],
    ['gacha', 'imagenpj', 'Imagen al azar', 1, 0, 0],
    ['gacha', 'videopj', 'Vídeo corto', 1, 0, 0],
    ['gacha', 'votar', 'Sube el valor', 1, 0, 0],
    ['gacha', 'cartas', 'Tus esperas', 1, 0, 0],
    ['gacha', 'vender', 'Pon a la venta', 1, 0, 0],
    ['gacha', 'mercado', 'Personajes en venta', 1, 0, 0],
    ['gacha', 'comprar', 'Compra personaje', 1, 0, 0],
    ['gacha', 'quitarventa', 'Retira de venta', 1, 0, 0],
    ['gacha', 'cambio', 'Propón intercambio', 1, 0, 0],
    ['gacha', 'regalar', 'Regala personaje', 1, 0, 0],
    ['gacha', 'regalartodo', 'Regala todo harem', 1, 0, 0],
    ['gacha', 'liberar', 'Suelta personaje', 1, 0, 0],
    ['gacha', 'favorita', 'Tu favorito', 1, 0, 0],
    ['gacha', 'album', 'Harems con más valor', 1, 0, 0],
    ['gacha', 'toppj', 'Personajes con más valor', 1, 0, 0],
    ['gacha', 'topfavoritos', 'Personajes favoritos', 1, 0, 0],
    ['gacha', 'serie', 'Personajes de obra', 1, 0, 0],
    ['gacha', 'listaseries', 'Todas las obras', 1, 0, 0],
    // Stickers
    ['stickers', 'sticker', 'Foto/GIF/vídeo a sticker', 0, 0, 0],
    ['stickers', 'sa', 'Sticker con sonido', 0, 0, 0],
    ['stickers', 'sapro', 'Sticker todo en un paso', 0, 0, 0],
    ['stickers', 'sp', 'Sticker premium', 0, 0, 1],
    ['stickers', 'wm', 'Tu firma en stickers', 0, 0, 0],
    ['stickers', 'pack', 'Crea tu pack', 0, 0, 0],
    ['stickers', 'buscapack', 'Busca packs', 0, 0, 0],
    ['stickers', 'brat', 'Sticker texto brat', 0, 0, 0],
    ['stickers', 'reaccionsticker', 'Reacciona con sticker', 0, 0, 0],
    // Edición
    ['edicion', 'sinfranjas', 'Quita las franjas', 0, 0, 0],
    ['edicion', 'rezise', 'Recorta a 512x512', 0, 0, 0],
    ['edicion', 'sinfondo', 'Quita el fondo', 0, 0, 0],
    ['edicion', 'hd', 'Mejora foto borrosa', 0, 0, 0],
    ['edicion', 'volumen', 'Sube el volumen', 0, 0, 0],
    ['edicion', 'cortar', 'Recorta audio/vídeo', 0, 0, 0],
    ['edicion', 'karaoke', 'Separa voz y música', 0, 0, 1],
    ['edicion', 'tomp3', 'Saca audio MP3', 0, 0, 0],
    ['edicion', 'toimg', 'Sticker a imagen', 0, 0, 0],
    ['edicion', 'tomp4', 'Convierte a MP4', 0, 0, 0],
    ['edicion', 'quality', 'Comprime archivo', 0, 0, 0],
    // Descargas
    ['descargas', 'tt', 'Vídeo de TikTok', 0, 0, 0],
    ['descargas', 'ig', 'Reel/fotos Instagram', 0, 0, 0],
    ['descargas', 'tw', 'Fotos/vídeos X', 0, 0, 0],
    ['descargas', 'fb', 'Vídeo Facebook', 0, 0, 0],
    ['descargas', 'threads', 'Fotos/vídeos Threads', 0, 0, 0],
    ['descargas', 'pinterest', 'Busca en Pinterest', 0, 0, 0],
    ['descargas', 'spotify', 'Canción de Spotify', 0, 0, 0],
    ['descargas', 'mediafire', 'Archivos MediaFire', 0, 0, 0],
    ['descargas', 'yt', 'Vídeo/canción YouTube', 0, 0, 0],
    ['descargas', 'ytaudio', 'Audio de YouTube', 0, 0, 0],
    ['descargas', 'ytvideo', 'Vídeo de YouTube', 0, 0, 0],
    ['descargas', 'manga', 'Busca manga', 0, 0, 0],
    ['descargas', 'mangadl', 'Descarga capítulos', 0, 0, 0],
    ['descargas', 'anime', 'Ficha de anime', 0, 0, 0],
    ['descargas', 'gif', 'Busca GIF', 0, 0, 0],
    ['descargas', 'tourl', 'Sube archivo y da enlace', 0, 0, 0],
    ['descargas', 'crearqr', 'Hace código QR', 0, 0, 0],
    ['descargas', 'wiki', 'Resumen Wikipedia', 0, 0, 0],
    ['descargas', 'shazam', 'Qué canción suena', 0, 0, 0],
    ['descargas', 'letra', 'Letra de canción', 0, 0, 0],
    ['descargas', 'traducir', 'Traduce texto/audio', 0, 0, 0],
    ['descargas', 'voz', 'Texto a nota de voz', 0, 0, 0],
    ['descargas', 'imitar', 'Voz de personaje', 0, 0, 1],
    ['descargas', 'leer', 'Texto de foto', 0, 0, 0],
    ['descargas', 'clima', 'El tiempo', 0, 0, 0],
    ['descargas', 'calcular', 'Calculadora', 0, 0, 0],
    ['descargas', 'hora', 'Hora en país', 0, 0, 0],
    ['descargas', 'msj', 'Mensaje privado', 0, 0, 0],
    ['descargas', 'tempmail', 'Correo temporal', 0, 0, 1],
    ['descargas', 'sorteo', 'Elige al azar', 0, 0, 0],
    ['descargas', 'dado', 'Tira un dado', 0, 0, 0],
    ['descargas', 'moneda', 'Cara o cruz', 0, 0, 0],
    ['descargas', 'formato', 'Arregla texto', 0, 0, 0],
    ['descargas', 'ping', 'Estado del servidor', 0, 0, 0],
    ['descargas', 'contador', 'Contador global', 0, 0, 0],
    // Grupo
    ['grupo', 'registrar', 'Regístrate en grupo', 1, 0, 0],
    ['grupo', 'reglas', 'Lee las reglas', 1, 0, 0],
    ['grupo', 'encuesta', 'Crea encuesta', 0, 0, 0],
    ['grupo', 'reportar', 'Avisa a admins', 1, 0, 0],
    ['grupo', 'esbot', 'Comprueba si es bot', 0, 0, 0],
    ['grupo', 'grupo', 'Ajustes del grupo', 0, 0, 0],
    ['grupo', 'afk', 'Avisa que no estás', 1, 0, 0],
    ['grupo', 'wallpaper', 'Fondo de chat', 0, 0, 0],
    // Interacciones
    ['interacciones', 'beso', 'Un beso con GIF', 1, 0, 0],
    ['interacciones', 'abrazo', 'Un abrazo', 1, 0, 0],
    ['interacciones', 'bonk', 'Golpe en cabeza', 1, 0, 0],
    ['interacciones', 'llorar', 'Sin mencionar', 1, 0, 0],
    ['interacciones', 'vinculo', 'Vuestra historia', 1, 0, 0],
    ['interacciones', 'interacciones', 'Lista 96 acciones', 0, 0, 0],
    // Memes
    ['memes', 'memes', 'Lista de memes', 0, 0, 0],
    ['memes', 'logros', 'Tus logros', 0, 0, 0],
    ['memes', 'cita', 'Mensaje hecho sticker', 0, 0, 0],
    ['memes', 'gaycard', 'Carnet LGBTQ+', 0, 0, 0],
    ['memes', 'otaku', 'Carnet de otaku', 0, 0, 0],
    ['memes', 'simp', 'Tarjeta de simp', 0, 0, 0],
    ['memes', 'sebusca', 'Cartel Se busca', 0, 0, 0],
    ['memes', 'scouter', 'Nivel de pelea', 0, 0, 0],
    ['memes', 'pokecarta', 'Carta Pokémon', 0, 0, 0],
    ['memes', 'jojo', 'To be continued', 0, 0, 0],
    ['memes', 'wasted', 'Wasted GTA', 0, 0, 0],
    ['memes', 'respect', 'Misión superada', 0, 0, 0],
    ['memes', 'amongus', 'Expulsado Among Us', 0, 0, 0],
    ['memes', 'ship', 'Compatibilidad', 1, 0, 0],
    ['memes', 'futcard', 'Carta futbolista', 0, 0, 0],
    ['memes', 'revista', 'Portada revista', 0, 0, 0],
    ['memes', 'thanos', 'Thanos precio', 0, 0, 0],
    ['memes', 'spiderman', 'Dos Spider-Man', 1, 0, 0],
    ['memes', 'batman', 'Batman corrige', 1, 0, 0],
    ['memes', 'siemprefue', 'Siempre lo fue', 0, 0, 0],
    ['memes', 'pigeon', 'Es una paloma', 0, 0, 0],
    ['memes', 'doge', 'Doge y Cheems', 0, 0, 0],
    ['memes', 'gru', 'Plan de Gru', 0, 0, 0],
    ['memes', 'calamardo', 'Calamardo ventana', 1, 0, 0],
    ['memes', 'pergamino', 'Pergamino verdad', 0, 0, 0],
    ['memes', 'elglobo', 'Globo se escapa', 0, 0, 0],
    ['memes', 'dosbotones', 'Difícil elección', 0, 0, 0],
    ['memes', 'todobien', 'Todo bien en llamas', 0, 0, 0],
    ['memes', 'stonks', 'Siempre hacia arriba', 0, 0, 0],
    ['memes', 'alianza', 'Choque de manos', 1, 0, 0],
    ['memes', 'noticia', 'Última hora', 0, 0, 0],
    ['memes', 'google', 'Lo que busca la gente', 0, 0, 0],
    ['memes', 'factura', 'Factura emocional', 0, 0, 0],
    ['memes', 'sims', 'Necesidades Sims', 0, 0, 0],
    ['memes', 'buzz', 'Buzz y Woody', 1, 0, 0],
    ['memes', 'scooby', 'Scooby-Doo', 0, 0, 0],
    ['memes', 'burla', 'Bob Esponja burla', 0, 0, 0],
    ['memes', 'galaxybrain', 'Cerebro se expande', 0, 0, 0],
    ['memes', 'letrero', 'No me hagas señalar', 0, 0, 0],
    ['memes', 'dragones', 'Tres dragones', 0, 0, 0],
    ['memes', 'megamind', 'Megamente pregunta', 0, 0, 0],
    ['memes', 'reunion', 'Reunión termina mal', 0, 0, 0],
    ['memes', 'trofeo', 'Aquí iría trofeo', 0, 0, 0],
    ['memes', 'doscaminos', 'Dos caminos', 0, 0, 0],
    ['memes', 'kermit', 'Rana lado oscuro', 0, 0, 0],
    ['memes', 'panik', 'Panik kalm panik', 0, 0, 0],
    ['memes', 'titere', 'Títere mira otro lado', 0, 0, 0],
    ['memes', 'cerodias', 'Cero días sin', 0, 0, 0],
    ['memes', 'migrana', 'Tipos dolor cabeza', 0, 0, 0],
    ['memes', 'esperando', 'Esqueleto esperando', 0, 0, 0],
    ['memes', 'pikachu', 'Pikachu sorprendido', 0, 0, 0],
    ['memes', 'imaginacion', 'Bob Esponja arcoíris', 0, 0, 0],
    ['memes', 'nuestro', 'Bugs Bunny', 0, 0, 0],
    ['memes', 'fry', 'Fry sospecha', 0, 0, 0],
    ['memes', 'elegante', 'Winnie Pooh esmoquin', 0, 0, 0],
    ['memes', 'triggered', 'Tiembla de rabia', 0, 0, 1],
    ['memes', 'petpet', 'Caricia cabeza', 0, 0, 1],
    ['memes', 'chasquido', 'Polvo Thanos', 0, 0, 1],
    // Control
    ['control', 'configurar', 'Configuración rápida', 1, 1, 0],
    ['control', 'activar', 'Panel funciones', 1, 1, 0],
    ['control', 'activar_antispam', 'Frena spam', 1, 1, 0],
    ['control', 'activar_antiporno', 'Borra +18', 1, 1, 0],
    ['control', 'noporn', 'Corrige falso positivo', 1, 1, 0],
    ['control', 'activar_antirrobo', 'Evita roben grupo', 1, 1, 0],
    ['control', 'filtro', 'Prohíbe palabra', 1, 1, 0],
    ['control', 'borrar', 'Borra mensaje', 1, 1, 0],
    ['control', 'promover', 'Da admin', 1, 1, 0],
    ['control', 'advertencias', 'Lista advertencias', 1, 1, 0],
    ['control', 'activar_modoadmin', 'Solo responde admins', 1, 1, 0],
    ['control', 'desactivar', 'Apaga comando', 1, 1, 0],
    ['control', 'actividad', 'Quién escribe más', 1, 1, 0],
    ['control', 'estadisticas', 'Estadísticas grupo', 1, 1, 0],
    ['control', 'activar_logros', 'Da logros graciosos', 1, 1, 0],
    ['control', 'activar_voces', 'Contesta en audio', 1, 1, 0],
    ['control', 'activar_informe', 'Estadísticas lunes', 1, 1, 1],
    ['control', 'inactivos', 'Quién no escribe', 1, 1, 0],
    // Moderación
    ['moderacion', 'advertir', 'Registra advertencia', 1, 1, 0],
    ['moderacion', 'expulsar', 'Expulsa con confirmación', 1, 1, 0],
    ['moderacion', 'cerrar', 'Cierra grupo', 1, 1, 0],
    ['moderacion', 'abrir', 'Abre grupo', 1, 1, 0],
    ['moderacion', 'horario', 'Horario del grupo', 1, 1, 0],
    ['moderacion', 'activar_ingresos', 'Aprueba quien entra', 1, 1, 0],
    ['moderacion', 'aprobar', 'Acepta solicitudes', 1, 1, 0],
    ['moderacion', 'activar_autoaprobar', 'Aprobación automática', 1, 1, 0],
    ['moderacion', 'reportes', 'Ver reportes', 1, 1, 0],
    ['moderacion', 'resolver', 'Cierra reporte', 1, 1, 0],
    ['moderacion', 'activar_antibots', 'Detecta bots', 1, 1, 0],
    ['moderacion', 'activar_antienlaces', 'Borra invitaciones', 1, 1, 0],
    ['moderacion', 'antienlaces', 'Elige enlaces borrados', 1, 1, 1],
    ['moderacion', 'listanegra', 'Lista negra grupo', 1, 1, 1],
    ['moderacion', 'activar_noregreso', 'Quien sale no vuelve', 1, 1, 1],
    ['moderacion', 'activar_antiraid', 'Antiraid cierra grupo', 1, 1, 1],
    ['moderacion', 'antibots_permitir', 'Marca bot confianza', 1, 1, 0],
    ['moderacion', 'radar', 'Estado radar', 1, 1, 0],
    ['moderacion', 'gestion', 'Panel avanzado', 1, 1, 0],
    // Organización
    ['organizacion', 'setreglas', 'Publica reglas', 1, 1, 0],
    ['organizacion', 'bienvenida', 'Tarjeta bienvenida', 1, 1, 0],
    ['organizacion', 'despedida', 'Tarjeta despedida', 1, 1, 0],
    ['organizacion', 'todos', 'Menciona a todos', 1, 1, 0],
    ['organizacion', 'notificar', 'Notifica sin lista', 1, 1, 0],
    ['organizacion', 'notificar_hora', 'Programa aviso', 1, 1, 1],
    ['organizacion', 'aviso', 'Aviso destacado', 1, 1, 0],
    ['organizacion', 'evento', 'Crea evento', 1, 1, 0],
    ['organizacion', 'setnombre', 'Cambia nombre grupo', 1, 1, 0],
    ['organizacion', 'setdesc', 'Cambia descripción', 1, 1, 0],
    ['organizacion', 'setfoto', 'Cambia foto grupo', 1, 1, 0],
    // Tu bot
    ['subbot', 'mibot', 'Crea tu bot', 0, 0, 0],
    ['subbot', 'premium', 'Tu plan premium', 0, 0, 0],
    ['subbot', 'terminos', 'Términos y condiciones', 0, 0, 0],
    ['subbot', 'check', 'Revisa número', 0, 0, 0],
    ['subbot', 'botpublico', 'Plaza fija gratis', 0, 0, 0],
    ['subbot', 'migrupo', 'Pon tu grupo en web', 0, 0, 0],
    ['subbot', 'idioma', 'Idioma del bot', 0, 0, 0],
    ['subbot', 'apagar', 'Apaga tu bot', 0, 0, 0],
    ['subbot', 'encender', 'Enciende tu bot', 0, 0, 0],
    ['subbot', 'subbots', 'Grupos con bot', 0, 0, 0],
    ['subbot', 'reportarfallo', 'Avisa error interno', 0, 0, 0],
    ['subbot', 'recibido', 'Confirma aviso', 0, 0, 0],
    ['subbot', 'borrarbot', 'Cierra sesión bot', 0, 0, 0],
  ];

  const insertMany = db.transaction((cmds) => {
    for (const cmd of cmds) {
      insertCmd.run(...cmd);
    }
  });

  insertMany(commands);
  console.log(`✓ Seeded ${commands.length} commands into database`);
}

module.exports = db;
