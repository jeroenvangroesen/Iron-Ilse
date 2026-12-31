// The first six positions are also the save IDs of the original chart.
export const chapters=[
 {name:'De Smaragdkust',enemy:'Vrijbuiters',captain:'Kapitein Rosa',theme:'lagoon',color:'#9fedb1',end:'Rosa strijkt haar vlag. De vissers wijzen je de doorgang naar de IJzerstraat.'},
 {name:'De IJzerstraat',enemy:'Rifwacht',captain:'Commandant Flint',theme:'ember',color:'#ffc67e',end:'De ketting over de zeestraat breekt. Achter de rook ligt het rijk van admiraal Voss.'},
 {name:'De Stormgordel',enemy:'Aslegioen',captain:'Admiraal Voss',theme:'storm',color:'#9de5ff',end:'De blokkade is gebroken. Van Schedelbaai tot Stormhart varen de handelsschepen weer vrij.'}
]
export const objectives={fort:'Vernietig het fort',stores:'Vernietig alle depots',guns:'Schakel alle kanonnen uit'}
export const missions=[
 ['Schedelbaai',3,'fort','Vrijbuiters eisen tol van onze vissers. Breek hun greep op de baai.','Stuur de speerdragers voorop. Beschiet het fort vanaf zee.'],
 ['Rietbank',3,'stores','De gestolen oogst ligt op de kade. Laat de rovers met lege handen achter.','Spaar je scheepsgeschut voor het verste depot.'],
 ['Askaap',4,'guns','Kanonnen op de kaap houden de graanschepen tegen. Maak de vaargeul vrij.','Laat boogschutters vanachter je frontlinie vuren.'],
 ['Tandrif',4,'stores','In de luwte van het rif stapelt Rosa haar kruitvaten op.','De depots zijn het doel. Laat het fort links liggen.'],
 ['Palmeiland',5,'guns','Een verborgen batterij dekt de toegang tot de Vuurkroon.','Concentreer je vuur op één kanon tegelijk.'],
 ['De Vuurkroon',6,'fort','Kapitein Rosa waakt zelf over de doorgang naar de IJzerstraat.','Haar fort schiet sneller bij halve sterkte. Bewaar je aanvalssignaal.'],
 ['Ankergrond',6,'fort','De Rifwacht heeft het oude loodsstation bezet. Heropen de ankerplaats.','Gebruik een stoomsloep voor extra vuursteun.'],
 ['Koperplaat',7,'stores','De smelters leveren koper aan de Rifwacht. Snijd de voorraadlijn af.','Kies het strand met de kortste route naar het eerste depot.'],
 ['Vuurtorenklif',8,'guns','Flint heeft zijn geschut rond het baken opgesteld.','Versterk boogpezen of speren in je academie voor vertrek.'],
 ['Roesthaven',9,'stores','Een konvooi vertrekt bij hoogwater. Haal de brandstof weg.','Bestook het meest afgelegen doel met je scheepsgeschut.'],
 ['De Smidse',10,'guns','De gieterij test haar nieuwe kustgeschut op onze vloot.','Val aan vanaf de flank en genees gewonde soldaten op tijd.'],
 ['Kettingslot',11,'fort','Flint trekt een ketting over de zeestraat. De lier staat in zijn fort.','De kruiser geeft extra vuursteun. Spaar een salvo voor de tweede fase.'],
 ['Witte Boeg',11,'fort','Het Aslegioen onderschept onze verkenners in de mist.','Verken eerst de schootsvelden van de batterijen.'],
 ['Mistbanken',12,'stores','Voss verstopt zijn voorraden tussen de wrakken.','Gebruik je aanvalssignaal zodra meerdere soldaten een depot raken.'],
 ['IJzelrif',13,'guns','Langs het rif staan de kanonnen die de koopvaardij verjagen.','Een schilddrager kan het vuur weghouden van je boogschutters.'],
 ['Poolnacht',14,'stores','Het laatste kolendepot van het legioen ligt achter de poolcirkel.','Gebruik je salvo’s op het depot dat het verst van het strand ligt.'],
 ['Donderpoort',16,'guns','Het vlaggenschip moet tussen twee kliffen door. Leg het geschut het zwijgen op.','Verdeel schade over de voorhoede en genees zodra de eerste linie wankelt.'],
 ['Stormhart',18,'fort','Admiraal Voss heeft zich verschanst in het hart van de storm. Breek de blokkade.','Laat je leger dichtbij komen en geef dan het aanvalssignaal. Het fort vuurt tweemaal zo fel bij halve sterkte.']
].map(([name,level,objective,brief,hint],id)=>{
 const chapter=Math.floor(id/6),{theme,enemy}=chapters[chapter]
 return {id,name,level,objective,brief,hint,chapter,enemy,theme,boss:id%6===5}
})
