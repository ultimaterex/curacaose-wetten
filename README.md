# Curaçaose Wetten

[Lezer](https://ultimaterex.github.io/curacaose-wetten/) · [Dekking en arbeidswetgeving](https://ultimaterex.github.io/curacaose-wetten/#/about) · [MCP-server](mcp/README.md)

De lezer combineert publicaties van [de overheid van Curaçao](https://gobiernu.cw/) en het [Ministerie van Financiën](https://minfin.cw/) met een apart archief uit [Lokale wet- en regelgeving](https://lokaleregelgeving.overheid.nl/). Het archief staat standaard uit. Kies Instellingen → Historisch archief tonen om de historische versies toe te voegen. De browser onthoudt de keuze. Rechtstreekse verwijzingen naar historische teksten blijven beschikbaar. De archiefteksten hebben als ingangsdatum 10 oktober 2010. De collectie is onvolledig. Publicaties worden niet automatisch bijgewerkt met wijzigingswetten. Controleer steeds de oorspronkelijke bron, inwerkingtreding en latere wijzigingen.

De catalogus in docs/data/laws_index.json bevat de bron en een controlewaarde per publicatie. Het aantal onderdelen omvat ook inleidingen. De automatische indeling en tekstherkenning kunnen afwijken, vooral bij tabellen, bijlagen en voetnoten. De classificatie is een zoekhulp. De teksten staan ook in [Markdown](markdown).

Start lokaal met `python -m http.server 8000 --directory docs` en ga naar http://localhost:8000/. De lezer is gebaseerd op [Surinaamse Wetten](https://github.com/ultimaterex/surinaamse-wetten). De code valt onder de MIT-licentie. Zie ook de licenties bij de meegeleverde bibliotheken.

De zoekfunctie voor het [publicatieregister](https://gobiernu.cw/nl/themas/wet-regelgeving/) gebruikt combinaties van P.B.-nummer en bronlink uit de jaaroverzichten. Titels kunnen verwijzen naar dezelfde publicatie. Een bronverwijzing betekent niet dat de tekst in de lezer is opgenomen. Het dekkingsrapport vergelijkt de GT-verwijzingen in de twee hoofdstukken Arbeid. Dat is geen controle van alle arbeidswetgeving.

Bij PDF- en XML-bestanden bevat de catalogus de SHA-256 van het bronbestand. Bij uit de online regeling overgenomen onderdelen staat een hash van de verwerkte tekst. Het register kan afzonderlijke versies en datums tonen. Controleer deze bij de overheid.



## Arbeid

De [leesversie van Boek 7A](https://ultimaterex.github.io/curacaose-wetten/#/law/bw7a-arbeid) verwerkt alleen de wijzigingen uit P.B. 2012, no. 24 in de historische titel over arbeid. De bron uit 2010 blijft apart beschikbaar. De leesversie is geen officiële consolidatie. In het dekkingsrapport staan ook de verschillen tussen bronnen, de besluiten over cessantia en verwijzingen naar verwante wetgeving.

## Versies en verbanden

[Voorbeeld bij de minimumlonen](https://ultimaterex.github.io/curacaose-wetten/#/law/pb-2022-135) · [Gegevens](docs/data/relations.json)

Het jaartal bij een officiële consolidatie is het publicatiejaar. De ingangsdatum betreft de regeling volgens het register of een expliciete bepaling. Controleer uitzonderingen, terugwerkende kracht en latere publicaties. Een thematische koppeling helpt bij het zoeken en heeft geen zelfstandig rechtsgevolg. Automatisch gevonden mogelijke wijzigingen en intrekkingen vragen broncontrole. Het ontbreken van koppelingen zegt niets over de geldigheid van een regeling.
