# Curaçaose Wetten

[Open de lezer](https://ultimaterex.github.io/curacaose-wetten/#/)

Doorzoek een selectie van de geconsolideerde teksten uit het Publicatieblad van Curaçao. Open de PDF bij een regeling voor de oorspronkelijke publicatie. De verzameling is onvolledig. Latere wijzigingen kunnen ontbreken en de automatisch verwerkte tekst kan fouten bevatten.

De lezer is gebaseerd op [Surinaamse Wetten](https://github.com/ultimaterex/surinaamse-wetten). De code valt onder de MIT-licentie. Zie ook de licenties bij de meegeleverde bibliotheken. De wetteksten zijn afkomstig van [de overheid van Curaçao](https://gobiernu.cw/).

De bestanden in docs/data en markdown worden automatisch bijgewerkt. De catalogus in docs/data/laws_index.json vermeldt per publicatie de bron en de SHA-256 van het PDF-bestand. Het aantal onderdelen omvat ook inleidingen.

Start lokaal met `python -m http.server 8000 --directory docs` en ga naar http://localhost:8000/.
