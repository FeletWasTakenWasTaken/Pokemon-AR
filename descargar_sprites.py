"""Baja sprites de Pokémon Showdown a la carpeta sprites/ (para usarlos en AR sin problemas de permisos).
Uso:  python descargar_sprites.py garchomp charizard-megax lucario
      python descargar_sprites.py --shiny garchomp
Después subí la carpeta sprites/ al repo, junto a index.html."""
import sys, os, urllib.request
args = sys.argv[1:]
shiny = "--shiny" in args
names = [a.lower() for a in args if not a.startswith("--")]
base = "https://play.pokemonshowdown.com/sprites/" + ("gen5ani-shiny/" if shiny else "gen5ani/")
out = os.path.join("sprites", "shiny") if shiny else "sprites"
os.makedirs(out, exist_ok=True)
for n in names:
    try:
        urllib.request.urlretrieve(base + n + ".gif", os.path.join(out, n + ".gif"))
        print("OK   ", n)
    except Exception as e:
        print("FALLÓ", n, "-", e)
