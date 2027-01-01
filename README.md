# FSBBot 🤖

> Crea tu propio bot de WhatsApp con juegos, economía, moderación, descargas y stickers.

Plataforma web completa para crear, personalizar y gestionar bots de WhatsApp. Incluye 370+ comandos, estética neon/cyan con menú estilo boxed, y configuración para despliegue en Render y Vercel.

![FSBBot](https://img.shields.io/badge/FSBBot-WhatsApp%20Bot-00f5d4?style=for-the-badge)

## ✨ Características

- 🎮 **370+ comandos**: juegos, economía RPG, casino, stickers, descargas, memes, moderación
- 🎨 **Menú estilo neon boxed**: basado en el estilo HUNCHO-MD con acentos cyan/morado
- 📱 **Responsive**: optimizado para móvil y desktop
- ⚡ **Ultra rápido**: compresión gzip, assets cacheados, zero JS framework
- 🛡️ **Seguridad**: headers de seguridad, sin dependencias innecesarias
- 🌐 **Deploy-ready**: configs para Render (blueprint) y Vercel

## 🚀 Deploy

### Render (Blueprint)

1. Sube este repo a GitHub
2. Ve a [render.com](https://render.com) → New → Web Service
3. Conecta tu repo — Render detecta automáticamente el `render.yaml`
4. Deploy automático desde cada push

```
Build Command: npm install
Start Command: npm start
```

### Vercel

1. Ve a [vercel.com](https://vercel.com) → Import Project
2. Selecciona este repo
3. Vercel detecta el `vercel.json` automáticamente
4. Deploy en ~10 segundos

```
Framework Preset: Other
Build Command: (leave empty)
Output Directory: public
```

### Local

```bash
npm install
npm start
# Abre http://localhost:3000
```

## 📁 Estructura

```
├── public/
│   ├── index.html          # Landing page (hero, funciones, grupos, planes, FAQ)
│   ├── menu.html           # 370+ comandos con menú neon boxed
│   ├── registro.html       # Formulario de registro
│   ├── premium.html        # Plan premium
│   ├── grupo.html          # Lista de grupos con bot
│   ├── grupos.html         # Guía: bot para grupos
│   ├── stickers.html       # Guía: stickers para WhatsApp
│   ├── css/style.css       # Estilos completos (dark neon theme)
│   ├── js/main.js          # Interactividad (FAQ, filtros, animaciones)
│   ├── js/data.js          # Datos: grupos + todos los comandos
│   └── img/favicon.svg     # Icono
├── server.js               # Express server con gzip + cache
├── render.yaml             # Blueprint para Render
├── vercel.json             # Config para Vercel
└── package.json
```

## 🎮 Comandos incluidos

| Categoría | Comandos |
|-----------|----------|
| 🎮 Juegos | 3 en raya, Uno, Mafia, Wordle, Torre, Arcade 3D, cartas anime |
| 💰 Economía | Trabajos, banco, mercado, robos, casino, gacha, ciudad neón |
| 🎨 Stickers | .s, .sa, .sapro, packs, firma, convertir |
| ⬇️ Descargas | TikTok, Instagram, X, YouTube, Spotify, Pinterest, manga |
| 👥 Grupo | Bienvenidas, interacciones, memes, AFK, encuestas |
| 🛡️ Moderación | Anti-spam, anti-porn, anti-links, anti-raid, antibots |
| 🤖 Tu bot | Personalización, idioma, on/off, check, reportes |

## 🎨 Estética

- **Tema**: Dark con acentos neon cyan (#00f5d4) y purple (#7b61ff)
- **Menú**: Estilo boxed de HUNCHO-MD con `╭━━〔 〕━━╮` borders
- **Tipografía**: Inter (UI) + JetBrains Mono (comandos)
- **Animaciones**: Fade-in al scroll, hover effects, contadores animados

## 📝 Licencia

MIT
