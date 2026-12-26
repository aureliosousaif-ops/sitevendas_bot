# Novas artes da Nickzinha

O site usa recortes da arte oficial (`frontend/public/mascot/`; a arte original foi removida a pedido do dono). Para ter poses novas no mesmo estilo,
gere numa ferramenta de imagem (Midjourney, Leonardo, Ideogram, Bing Image Creator…) **anexando a arte oficial
como referência de personagem** e use os prompts abaixo.

## Estilo base (cole no começo de todo prompt)

```
anime girl, long dark hair with magenta highlights, pink eyes, pink ribbon bow and small crown hairclip,
black choker with heart pendant, black oversized hoodie, neon magenta and violet lighting, glowing outlines,
dark background #09090D, neon crowns, hearts and chains, high detail anime illustration, sharp lineart
```

## Peças que o site usa

| Arquivo final | Uso | Prompt (depois do estilo base) | Proporção |
|---|---|---|---|
| `nickzinha-hero-v3.webp` | Retrato do topo | `confident smile, winking, finger near cheek, half body, facing viewer, centered` | 10:11 (900×990) |
| `nickzinha-bust-v3.webp` | Chamada final e telas | `waving hello, cheerful, bust shot, looking at viewer` | 10:11 (540×594) |
| `nickzinha-avatar-v2.webp` | Avatar no chat e na logo | `face close-up, smiling, centered, circular crop friendly` | 1:1 (256×256) |
| `nickzinha-face-v2.webp` | Rosto em mensagens de aviso | `face close-up, gentle smile, slight head tilt` | 1:1 (400×400) |
| `../art/erro.webp` (substitui a antiga "comando inválido") | Páginas de erro e 404 | `waving, banner composition, character on the right, empty space on the left` | 16:9 (1600×900) |

Evite no prompt: texto, logotipos, marcas d'água, fundo claro.

## Como trocar

1. Salve a imagem em `frontend/public/mascot/` com **um nome novo** (ex.: `nickzinha-hero-v4.webp`), para o
   navegador não mostrar a versão antiga em cache.
2. Atualize o caminho e o tamanho em `frontend/src/components/brand/mascot-assets.ts`.
3. Se quiser a mesma vinheta escura do site, rode `docs/mascot_v3.py` adaptando o arquivo de entrada.
