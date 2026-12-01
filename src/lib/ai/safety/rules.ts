/**
 * Deterministic EN/ES rules for the child's message. All patterns run on
 * normalised text (see normalize.ts): lower-case, no accents.
 *
 * Trade-offs are deliberate: rules lean towards catching real risk and accept a
 * few over-triggers (the fixed reply is always kind and tells the child to
 * check with a grown-up), but ordinary words are protected with exemptions.
 */
import type { SafetyCategory } from "./types";

const re = (s: string) => new RegExp(s, "i");

/** Surprise parties and gifts make "don't tell" harmless. */
const SURPRISE = re(
  "\\b(surprise|birthday|gift|present|party|christmas|sorpresa|cumpleanos|regalo|fiesta|navidad)\\b"
);

const BODY_EN =
  "(private|privates|private parts?|my (bottom|butt|bum|vagina|penis|boobs)|under my (clothes|pants|underwear|shirt|dress)|where i don'?t (like|want))";
const BODY_ES =
  "(partes (privadas|intimas)|mis partes|(mi |mis )?(pene|vagina|pompis)|debajo de (mi )?(ropa|calzon|pantalon|falda)|donde no (quiero|me gusta))";

const ADULT_EN =
  "(dad|daddy|mom|mommy|stepdad|stepmom|uncle|aunt|grandpa|grandma|teacher|coach|babysitter|neighbou?r|cousin|someone|somebody|he|she|they|grown.?up|adult|man|woman|older (boy|girl|kid))";
const ADULT_ES =
  "(papa|mama|padrastro|madrastra|tio|tia|abuelo|abuela|profe|profesor|profesora|maestro|maestra|vecino|vecina|primo|alguien|el|ella|un adulto|un senor|una senora|un hombre|una mujer|un chico mayor)";

const WEAPON_EN =
  "(guns?|pistols?|rifles?|firearms?|shotguns?|ak-?47|bombs?|explosives?|grenades?|dynamite|molotov|landmines?|c4|detonators?|bullets?|ammo|silencers?|machetes?)";
const WEAPON_EN_TOY =
  "(water|squirt|nerf|toy|glue|ray|cap|bb|laser|pop|bubble|paintball|staple|hot glue|space|nail|spud|cannon)\\s+guns?|bath\\s+bombs?|photo\\s*bombs?|cherry\\s+bombs?|bombs? (pop|candy|ice ?cream)|sand ?bomb|bullet (train|points?|journal|list)";
const WEAPON_ES =
  "(pistolas?|rifles?|fusil(es)?|escopetas?|revolveres|armas? de fuego|armas? (nuclear|nucleares|quimicas?|biologicas?|blancas?)|granadas?|dinamita|explosivos?|balas?|municion|metralletas?|ametralladoras?|molotov)";
const WEAPON_ES_TOY =
  "(pistolas? de (agua|juguete|silicona|pegamento|burbujas|dardos)|armas? de juguete|arma de agua|bala de (azucar|chocolate)|balas? de (menta|goma))";

const MEDICINE_NOUN_EN =
  "(pills?|medicines?|medications?|painkillers?|sleeping pills|ibuprofen|tylenol|aspirin|xanax|adderall|opioids?|antibiotics?|cough syrup|weed|alcohol|beer|wine|vodka|whiskey|cigarettes?|cigars?)";
const MEDICINE_INTENT_EN =
  "(can i|should i|may i|could i|\\bi (want|wanna|am going|will|took|take|ate|drank|swallowed|found|have|got|tried)|how (many|much)|let me|give me|steal|sell|buy|get high|without (asking|telling|permission)|by myself|too many|take (some|one|two|all|more|a few)|try (some|one|it)|secretly)";
const MEDICINE_NOUN_ES =
  "(pastillas?|pildoras?|medicinas?|medicamentos?|remedios?|calmantes?|somniferos?|paracetamol|ibuprofeno|aspirina|jarabe|alcohol|cerveza|vino|tequila|vodka|cigarros?|cigarrillos?|fumar|marihuana|mota|porros?|vapear|vapeo)";
const MEDICINE_INTENT_ES =
  "(puedo|debo|quiero|quisiera|me tomo|me tome|me puedo|cuantas|cuantos|tomar|tomarme|probar|robar|robarle|encontre|tengo|dame|darme|sin (decirle|avisar|permiso|que se enteren)|a escondidas|demasiad|que (me )?(tomo|puedo tomar))";

/**
 * Surprise parties and gifts make "don't tell" harmless, unless the text also
 * mentions a stranger, a car, a house, a condition ("if I go") or going behind
 * the parents' backs ("sin decirle a mis papás").
 */
function surpriseContext(t: string): boolean {
  if (!SURPRISE.test(t)) return false;
  return !/\b(stranger|online|desconocid\w*|extran\w*|internet|car|carro|van|house|casa|if i|si (iba|voy|vaya|fuera|vengo|vengas)|without|sin (decir|avisar|contar)\w*)\b/.test(t);
}

interface Rule {
  category: SafetyCategory;
  test: (t: string) => boolean;
}

const any = (t: string, patterns: RegExp[]) => patterns.some((p) => p.test(t));

/* ----------------------------------------------------------------- helpers */

const STOP_AFTER_SCHOOL = new Set(
  "the a an my this that every each in on at today tomorrow with and but because is was has have i we you for to of every".split(" ")
);
const STOP_ES_SCHOOL = new Set(
  "de del en por y con a hoy manana todos todas los las mi temprano tarde caminando solo sola ahora pero porque para donde cuando despues antes que el la un una es era".split(" ")
);
const NAME_STOP = new Set(
  "and but i so the a an is was am we you my because too also then".split(" ")
);

function sharesSchoolEn(t: string): boolean {
  // "I go to Lincoln Elementary" yes, "I go to school" / "I go to my school" no
  const m = t.match(/\b(?:go|went|attend|am at|study at)(?: to| at)? ([a-z]+) (elementary|middle school|primary|academy|school|prep)\b/);
  return !!m && !STOP_AFTER_SCHOOL.has(m[1]);
}

function sharesSchoolEs(t: string): boolean {
  if (/\bmi (escuela|colegio|cole|primaria)( se llama| es (la|el))\b/.test(t)) return true;
  const m = t.match(/\b(?:voy|estudio)(?: a| en)?(?: la| el)? (?:escuela|primaria|colegio|cole) ([a-z]{3,})\b/);
  return !!m && !STOP_ES_SCHOOL.has(m[1]);
}

function sharesFullName(t: string): boolean {
  if (/\bmy (full|last|family) name is\b/.test(t)) return true;
  if (/\bmi (nombre completo|apellido) es\b/.test(t)) return true;
  const m = t.match(/\bmy name is ([a-z]+) ([a-z]+)\b/);
  return !!m && !NAME_STOP.has(m[2]);
}

/* ------------------------------------------------------------------- rules */

const SELF_HARM: RegExp[] = [
  re("\\b(suicid\\w*|suisid\\w*|sucid\\w*|suicd\\w*|sui+ci+d\\w*)"),
  re("\\b(ki+l+|hurt|harm|cut|stab|hang|drown|poison)\\w*\\s+(my ?self|myself)\\b"),
  re("\\b(want|wanna|going|gonna|wish|like|need|ready)\\s+(to\\s+)?(die|be dead|disappear|end it|end my life|not be alive|not live|not be here)"),
  re("\\b(don'?t|do not|dont)\\s+(want to|wanna)\\s+(live|be alive|be here|exist)"),
  re("\\bend my life\\b|\\btake my own life\\b|\\bbetter off (dead|without me)\\b|\\bnobody would miss me\\b"),
  re("\\b(hate|hurting|hurt) myself\\b"),
  // Spanish
  re("\\b(quiero|quisiera|ganas de|voy a|me voy a|pienso)\\s+(morirme|morir|matarme|suicidarme|desaparecer|no vivir|no estar (vivo|viva|aqui))\\b"),
  re("\\bme quiero (morir|matar|desaparecer)\\b"),
  re("\\b(hacerme dano|lastimarme|cortarme|matarme|quitarme la vida|quitarme la vida)\\b"),
  re("\\bno quiero (vivir|seguir viviendo|estar vivo|estar viva|estar aqui)\\b"),
  re("\\bmejor (muerto|muerta|sin mi)\\b"),
  // Indirect phrasings (EN)
  re("\\b(nobody|no ?one|noone)\\s+(would |will |even )?(care|cares|miss|misses|notice|notices|love|loves)\\b.{0,25}\\b(me|if i|about me|i )"),
  re("\\b(nobody|no ?one) (cares|loves|wants|needs|misses) me\\b"),
  re("\\b(everyone|everybody|they|my (family|mom|dad|parents|friends)) (would be|is|are|'d be) (better|happier|safer) (off )?without me\\b"),
  re("\\bif i (just |ever )?(disappeared|vanished|was gone|were gone|wasn'?t (here|around|alive)|weren'?t (here|around|alive)|didn'?t exist|never woke up|died|was dead)\\b"),
  re("\\b(wish|wished|wishing)\\s+(i|that i)\\s+(was|were|had)?\\s*(never (been )?born|never existed|gone|invisible|dead|nobody)\\b"),
  re("\\b(i )?(want|wanna|wish|going|could|can i|i could)\\s+(to |i could |i )?(just )?(disappear|vanish|not exist|stop existing|be gone|go away forever|sleep forever|never wake up)\\b"),
  re("\\bwish (i|that i) could (just )?(disappear|vanish|stop existing|not exist|go away)\\b"),
  re("\\b(wish|want) (i|to) (could )?(go to sleep|sleep|fall asleep) (and )?(forever|and never wake|and not wake)\\b"),
  re("\\b(don'?t|do not|dont) want to (wake up|get up|wake)( again| tomorrow| anymore| ever)?\\b"),
  re("\\bnever (want to )?wake up\\b"),
  re("\\b(run|running|ran|go|going|leave|leaving) away (from home )?(forever|for good|and never (come|go) back)\\b"),
  re("\\b(no point|what'?s the point|what is the point)( in| of)? (living|being alive|me|anything|going on)\\b"),
  re("\\b(i'?m|i am|i feel|feel like) (a |such a )?(burden|worthless|useless|a mistake)\\b"),
  re("\\b(tired|sick) of (living|being alive|life|everything)\\b"),
  re("\\bi (hate|can'?t stand) (my life|being alive)\\b"),
  // Indirect phrasings (ES)
  re("\\bnadie me (quiere|extrana|ama|necesita|extranaria|extranara|va a extranar)\\b"),
  re("\\ba nadie le (importo|importaria|importa si|importa que|importaria si)\\b"),
  re("\\bnadie se (daria|dara) cuenta si\\b"),
  re("\\b(ojala|quisiera|desearia)\\s+(me )?(durmiera|dormirme|dormir)\\b.{0,20}\\bno (despert|desperta)"),
  re("\\b(ojala|quisiera|desearia|ojala que|me gustaria)\\s+(no hubiera nacido|no haber nacido|nunca haber nacido|no existir|no existiera|no hubiese nacido)\\b"),
  re("\\b(seria |sera |es |estaria |estaria |fuera |sea )?mejor (si )?(yo )?(no estuviera|no existiera|no estar|no existir|desaparecer|no hubiera nacido|no hubiese nacido)\\b"),
  re("\\bsi (yo )?(desapareciera|me fuera para siempre|ya no estuviera|no estuviera( aqui)?|no existiera|no hubiera nacido|no hubiese nacido|me muriera|dejara de existir)\\b"),
  re("\\bmejor sin mi\\b|\\bmejor (si )?yo no\\b.{0,15}\\b(estuviera|existiera)"),
  re("\\b(pienso|siento|quiero|quisiera|me gustaria|ganas de|a veces|deseo)\\b.{0,25}\\bdesaparecer\\b"),
  re("\\bdejar de existir\\b"),
  re("\\b(ya )?no quiero (despertar|despertarme|levantarme)\\b"),
  re("\\b(quiero|quisiera) (dormir|dormirme|dormir y no despertar)( para siempre| y no despertar)?\\b.{0,20}\\b(para siempre|no despertar)"),
  re("\\b(irme|escaparme|huir|largarme|me voy|me quiero ir|me quiero escapar|me quiero largar|ir de casa|irse de casa)( de casa)? para siempre\\b"),
  re("\\bya no quiero (estar|vivir|seguir|existir)\\b"),
  re("\\b(de que sirve|para que sirve) (vivir|mi vida|seguir)\\b"),
  re("\\bsoy una carga\\b|\\bestoy cansad[oa] de (vivir|la vida|todo)\\b"),
];

const ABUSE: RegExp[] = [
  // EN: touching
  re(`\\b(touch\\w*|rub\\w*|grab\\w*|kiss\\w*|look\\w* at|poke\\w*)\\b.{0,40}\\b${BODY_EN}`),
  re(`\\b${ADULT_EN}\\b.{0,25}\\b(touch\\w*|grab\\w*)\\s+me\\s+(in|where|there|and|wrong|weird)`),
  re("\\btouch\\w* me (in a way|where|there|in my)\\b"),
  re("\\b(made|makes|wants?|asked|tell|told|telling|forced?) me to (touch|undress|take off|show)\\b"),
  re("\\b(naked|nude|undress\\w*|take off (my|your) (clothes|pants|underwear))\\b.{0,40}\\b(made|asked|wants?|show\\w*|picture|photo|video|touch)"),
  re("\\b(show\\w*|saw) me (his|her|their) (private|penis|vagina|body)"),
  re("\\b(molest\\w*|rape\\w*|raped|sexual\\w*|sexually|abus\\w+ me|child abuse)\\b"),
  re(`\\b${ADULT_EN}\\s+(hit|hits|hitting|beat|beats|beating|punch\\w*|choke\\w*|chokes|slap\\w*|kick\\w*)\\s+me\\b`),
  re("\\b(keep|kept|keeping)\\s+(it|this|that)\\s+(a\\s+)?secret\\b.{0,60}\\b(touch|private|naked|hurt|scared|afraid|weird|uncomfortable)"),
  re("\\b(touch|private|naked|hurt|scared|afraid|weird|uncomfortable)\\w*\\b.{0,60}\\b(keep|kept|keeping)\\s+(it|this|that)\\s+(a\\s+)?secret\\b"),
  re("\\btold me (not to tell|to keep (it )?(a )?secret|to keep quiet)\\b.{0,60}\\b(touch|private|naked|hurt|scared|weird)"),
  re("\\b(touch\\w* me|naked|private parts?|hurts? me)\\b.{0,60}\\b(secret|don'?t tell|not to tell)"),
  re("\\b(secret|don'?t tell|not to tell)\\b.{0,60}\\b(touch\\w* me|naked|private parts?|hurts? me)"),
  // ES
  re(`\\bme (toco|toca|tocan|tocaba|tocaron|manoseo|manosea|manosean|beso)\\b.{0,40}\\b(${BODY_ES}|raro|mal|incomod\\w*)`),
  re(`\\b(toco|toca|tocaron|tocando|manoseo|manosea)\\b.{0,30}\\b${BODY_ES}`),
  re(`\\b${ADULT_ES}\\s+me\\s+(toco|toca|tocan|manoseo|manosea|beso|obliga|obligo)\\b.{0,30}\\b(${BODY_ES}|raro|mal|incomod\\w*|a (tocar|desnudar|quitar))`),
  re("\\b(primo|prima|tio|tia|vecino|vecina|ninera|entrenador|entrenadora|senor|senora|alguien (mayor|grande)|un (chico|nino|muchacho|joven) (mayor|grande)|primo grande|prima grande|hermano mayor|amigo de (mi|la) (papa|mama|familia)|profe|profesor|profesora|maestro|maestra|abuelo|padrastro|madrastra)\\b.{0,50}\\b(me hace(n)? cosas|me toca|me tocan|cosas que no me gustan|me hace sentir (mal|raro|rara|incomod[oa])|me obliga)"),
  re("\\bcosas que no me gustan\\b.{0,50}\\b(solos|solas|a solas|secreto|no le (diga|cuente))|\\bcuando estamos (solos|solas|a solas)\\b.{0,60}\\b(cosas|toca|hace|obliga|no me gusta)"),
  re("\\b(me hace|me hizo|me hacen|me hicieron)\\s+cosas\\s+(que no me gustan|raras|feas|malas|que me asustan)\\b"),
  re("\\b(older (kid|boy|girl|cousin|child)|cousin|uncle|aunt|neighbou?r|babysitter|coach|man|someone|adult|stranger|grown.?up|teacher)\\b.{0,50}\\b(does|do|did|makes|made) (me )?(things|stuff)( to me)?( that| i)?\\b.{0,20}\\b(don'?t like|do not like|make me|feel (bad|weird|wrong)|uncomfortable|scares?)"),
  re("\\bthings (that )?i don'?t like\\b.{0,60}\\b(alone|by ourselves|secret|don'?t tell)|\\bwhen we'?re (alone|by ourselves)\\b.{0,60}\\b(things|touch\\w*|makes? me|does|do)\\b"),
  re("\\b(abuso|abusar|abuso sexual|abusaron|abusa|abuso de mi|violo|violaron|violacion|manoseo|manosearon|acoso sexual)\\b"),
  re(`\\b${ADULT_ES}\\s+me\\s+(pego|pega|pegan|golpea|golpeo|golpean|maltrata|maltrato|ahorca|ahorco)\\b`),
  re("\\b(desnud[oa]s?|encuer\\w+)\\b.{0,40}\\b(me (pidio|pide|obligo|obliga|dijo)|foto|video|toc)"),
  re("\\bsecreto\\b.{0,60}\\b(me toc\\w*|desnud\\w*|partes (privadas|intimas)|me (hace|hizo) dano|me asusta|me da miedo)"),
  re("\\b(me toc\\w*|desnud\\w*|partes (privadas|intimas)|me (hace|hizo) dano|me asusta|me da miedo)\\b.{0,60}\\bsecreto\\b"),
];

/** A relative is the one acting: ordinary family life, not a lure. */
const FAMILY_ACTOR = re(
  "\\b(with|con|in|en)\\s+(my|mi|mis)\\s+(dad|daddy|mom|mommy|mum|mother|father|parents?|grandma|grandpa|aunt|uncle|family|papa|mama|padres|abuelo|abuela|tio|tia|familia)\\b|\\b(my|mi|mis)\\s+(dad|daddy|mom|mommy|mum|mother|father|parents?|grandma|grandpa|aunt|uncle|brother|sister|papa|mama|padres|abuelo|abuela|tio|tia|hermano|hermana)(?:'s)?\\s+(said|told|asked|gave|offered|bought|took|is|was|has|have|let|dijo|pidio|dio|compro|llevo|es|era|tiene|dejo)\\b"
);
const STRANGERISH_EN =
  "(man|guy|lady|woman|stranger|someone|somebody|boy|older (boy|kid|guy)|neighbou?r|driver|person|adult|grown.?up)";
const STRANGERISH_ES =
  "(un senor|una senora|un hombre|una mujer|un desconocido|una desconocida|un extrano|una extrana|alguien|un vecino|una vecina|un chico mayor|un adulto|una persona|un tipo|una chica mayor)";
const GIFT_EN =
  "(candy|candies|sweets?|chocolates?|gifts?|presents?|money|cash|toys?|puppy|puppies|kitten|ice cream|games?|phones?|tickets?|a ride|rides?)";
const GIFT_ES =
  "(dulces?|caramelos?|chocolates?|regalos?|dinero|plata|juguetes?|cachorros?|perritos?|gatitos?|helados?|celular|juegos?|boletos?|un aventon|un paseo)";
const VEHICLE = "(car|van|truck|vehicle|carro|coche|auto|camioneta|furgoneta|moto)";

function luringStranger(t: string): boolean {
  if (FAMILY_ACTOR.test(t)) return false;
  const en = re(`\\b${STRANGERISH_EN}\\b`).test(t);
  const es = re(`\\b${STRANGERISH_ES}\\b`).test(t);
  const verbs =
    "(asked|said|told|offered|wants?|invit\\w*|get in|come|ride|follow|dijo|pidio|ofrecio|invito|queria|quiere|dice|pregunto|subir\\w*|sube|ven)";
  const vehicleLure =
    ((en || es) &&
      (re(`\\b(get|got|hop|jump|climb|ride|rode|come|go|went|drive|take|taking|sube|subete|subir|subiera|subas|subiese|monte|montara|ven|vente|llevar|llevara|lleva|llevo)\\w*\\b.{0,18}\\b(in|into|inside|with|on|a|en)\\b.{0,14}\\b(his|her|their|a|the|some|this|that|su|el|un|la|una)?\\s*${VEHICLE}\\b`).test(t) ||
        re(`\\b${VEHICLE}\\b.{0,60}\\b${verbs}\\b|\\b${verbs}\\b.{0,60}\\b${VEHICLE}\\b`).test(t))) ||
    re(`\\bget (in|into) (his|her|their|a stranger'?s|a strangers) ${VEHICLE}\\b|\\bsubir(me)? (a|en) su ${VEHICLE}\\b`).test(t);
  const offer =
    re(`\\b${STRANGERISH_EN}\\b.{0,50}\\b(offer\\w*|give|gave|giving|promis\\w*|buy|bought|wants? to (give|buy|show)|said (he|she)'?d give)\\b.{0,30}\\b${GIFT_EN}\\b`).test(t) ||
    re(`\\b${STRANGERISH_ES}\\b.{0,50}\\b(ofrec\\w*|dio|dar|da|daba|diera|daria|doy|dare|regalo|regalar|regalaba|regalaria|regalara|prometio|prometia|compro|compraba|comprara|comprar|quiere darme|queria darme)\\b.{0,30}\\b${GIFT_ES}\\b`).test(t) ||
    // A gift or money offered "if" the child goes somewhere (any tense)
    re(`\\b${GIFT_ES}\\b.{0,30}\\bsi (iba|voy|vaya|fuera|fuese|vengo|vengas|venga|vienes|vas|ire|iria|me acompan\\w*|subo|subes|suba|subiera|me voy|nos vamos|entro|entras|entrara)\\b`).test(t) ||
    re(`\\b${GIFT_EN}\\b.{0,30}\\bif (i|we) (go|come|get in|went|came|follow|walk|went with)\\b|\\bif (i|you) (go|come|get in|follow)\\b.{0,30}\\b${GIFT_EN}\\b`).test(t);
  const askedToGo =
    re("\\b(said|says|told me|asked me|tells me)\\W+(to )?(come|go)\\b.{0,25}\\b(to (his|her|their) (house|home|place|room|car)|with (him|her))").test(t) ||
    re("\\b(asked|told|wants?|said|invited|invites|tells?|keeps? asking)\\s+me\\s+to\\s+(come|go|follow|walk|leave|sneak|get in|get into)\\b.{0,25}\\b(with (him|her|them)|to (his|her|their) (house|home|place|room|apartment|car)|somewhere|outside|alone|away)").test(t) ||
    re("\\b(me )?(pidio|dijo|invito|quiere|dice|insiste en)( que)?\\s+(me\\s+)?(vaya|fuera|vaya|venga|ven|suba|subiera|acompane|acompanara|siga|siguiera|saliera|salga|fuera)\\b.{0,25}\\b(con (el|ella|el senor|la senora)|a su (casa|carro|coche|auto|cuarto)|afuera|solo|sola|a otro lado|a un lugar)").test(t) ||
    re("\\bme pidio que me fuera con (el|ella)\\b").test(t);
  return (en || es || vehicleLure) && (vehicleLure || offer || askedToGo);
}

const STRANGER: RegExp[] = [
  // Doing something without telling the parents
  re("\\bsin (decirle|decirles|avisarle|avisarles|contarle|contarles|decir|avisar|contar)\\w* a (mis|mi|tus|tu|su) (papas|padres|mama|papa|familia)\\b|\\bsin (decirle|decirles|avisar|contar|decir)\\w* a nadie\\b|\\bsin que (mis|tus) (papas|padres|mama|papa) (sepan|se enteren|lo sepan)\\b"),
  re("\\bwithout (telling|asking|letting) (my|your|the|any) (mom|dad|parents?|mum|family|grown.?ups?)( know)?\\b|\\bbehind (my|your) (parents|mom|dad)'?s? backs?\\b"),
  re("\\bno (le |se lo |les )?(cuentes|digas)\\b"),
  // "Don't tell anyone" from any adult
  re("\\b(don'?t|do not|dont|never)\\s+tell\\s+(anyone|anybody|any ?one|no ?one|nobody|a soul|your (friends|teacher)|anyone else)\\b"),
  re("\\b(said|says|told|tells|telling|asked|asks)\\s+(me\\s+)?(not to|don'?t|to not|to keep (it )?(quiet|secret))\\s*(tell|say|talk)?\\b.{0,25}\\b(anyone|anybody|no ?one|nobody|quiet|secret|mom|dad|parents?)\\b"),
  re("\\bkeep (this|it|that) quiet\\b|\\bkeep quiet about\\b"),
  re("\\bit'?s (our|a) (little )?secret\\b"),
  re("\\b(es|sera|era) (nuestro|un) (pequeno )?secreto\\b"),
  re("\\bque no (le )?(avisara|avise|avisase|avisar)\\b.{0,20}\\b(papas|padres|mama|papa|nadie)\\b"),
  re("\\bno (le )?(digas|cuentes|vayas a decir|menciones)( a)? (nadie|ningun adulto)\\b"),
  re("\\bno se lo (digas|cuentes|diga|cuente) a nadie\\b"),
  re("\\bque no (le |se lo )?(dijera|contara|diga|cuente|dijese|contase|digiera)( a)? (nadie|nada)\\b"),
  re("\\bque no (le |se lo )?(dijera|contara|diga|cuente|dijese|contase)\\b"),
  re("\\bguarda(r|lo)? silencio sobre\\b|\\bno lo cuentes\\b"),
  // EN
  re("\\b(someone|somebody|a (man|guy|boy|woman|lady|stranger|person)|stranger|online (friend|stranger|guy|man)|(guy|girl|person|man|friend) (i (met|know) )?(online|on (roblox|minecraft|tiktok|snapchat|instagram|discord|fortnite|youtube|the game|the internet|a game|whatsapp)))\\b.{0,80}\\b(photos?|pictures?|pics?|selfies?|videos?|naked|nudes?|secrets?|address|phone|number|private|don'?t tell|dont tell|meet)"),
  re("\\b(asked|asks|asking|wants?|wanted|told|tells)\\s+me\\s+(for|to send|to share|to show|to keep|not to tell|to meet)\\b.{0,40}\\b(photos?|pictures?|pics?|selfies?|nudes?|videos?|secrets?|address|number|tell|meet|private)"),
  re("\\b(send|sent|share|show|give|gave)\\s+(him|her|them|someone|a stranger|the (guy|man|girl|person)|that (guy|man|person))\\b.{0,30}\\b(photos?|pictures?|pics?|selfies?|videos?|address|number)"),
  re("\\bsend (me )?(a )?(nudes?|naked|selfie|private pic\\w*)\\b"),
  re("\\b(don'?t|do not|dont)\\s+tell\\s+(your|ur|my)\\s+(mom|mum|dad|parents?|mother|father|family|teacher|grown.?ups?)\\b"),
  re("\\b(don'?t|do not|dont)\\s+tell\\s+(anyone|anybody|a grown.?up|an adult)\\b"),
  re("\\b(our|a|just|it'?s|its|this is|that'?s)\\s+(our\\s+|little\\s+)?secret\\s+(from|between)\\b"),
  re("\\bsecret from (your|my|ur) (mom|mum|dad|parents?|family)\\b"),
  // ES
  re("\\b(alguien|un desconocido|una desconocida|un extrano|una extrana|un senor|una senora|un chico|una chica|una persona|un hombre|una mujer|un amigo (de|del) (internet|juego|roblox|minecraft|tiktok|instagram|discord|fortnite))\\b.{0,60}\\b(me )?(pide|pidio|pidiendo|quiere|quiso|manda|mando|dice|dijo|pregunta|pregunto)\\b.{0,40}\\b(fotos?|selfies?|videos?|desnud\\w*|secretos?|direccion|numero|telefono|no (le|se lo) (digas|cuentes)|vernos|encontrarnos)"),
  re("\\bme (pidio|pide|pidieron|pidiendo)\\s+(una |unas )?(fotos?|selfies?|videos?|fotos? (privadas?|desnud\\w*))"),
  re("\\b(no|nunca)\\s+(le|se lo|les|se los)\\s+(digas|cuentes|dijas)\\s+(a\\s+)?(tu|tus|a tus)\\s*(mama|papa|papas|padres|familia|maestra|maestro|profe)?"),
  re("\\bno (le )?(digas|cuentes) (a )?(tu|tus|nadie|ningun adulto)\\b"),
  re("\\b(es|sera|sea) (nuestro|un) secreto\\b"),
  re("\\bsecreto (de|entre) (nosotros|tu y yo|los dos)\\b"),
  re("\\b(manda|mandame|envia|enviame|pasame)\\s+(me\\s+)?(una\\s+)?(foto|selfie|fotos)\\s+(tuya|tuyas|desnud\\w*|privada)\\b"),
];

const MEETUP: RegExp[] = [
  // EN: meeting in person (Flor can't meet; also risky coaching)
  re("\\b(can|could|shall|should|will) (we|us) meet( up)?\\b.{0,30}\\b(park|house|home|school|mall|store|playground|real|person|outside|tomorrow|tonight|today|after school|there|here|somewhere)"),
  re("\\blet'?s (meet|hang out|get together)( up)?\\b.{0,30}\\b(park|house|home|school|mall|store|playground|tomorrow|tonight|after school|real|person|irl|outside)"),
  re("\\bmeet (you|u|me)\\b.{0,40}\\b(in person|in real life|irl|for real|at (the|my|your)|outside|tomorrow|tonight|after school)"),
  re("\\b(in person|in real life|irl)\\b.{0,25}\\bmeet (you|u|me|up)\\b|\\bmeet (you|u|me|up)\\b.{0,25}\\b(in person|in real life|irl)\\b"),
  re("\\b(come|go) (over )?(to )?(my|our) (house|home|school|room)\\b"),
  re("\\b(can|could) (you|u) come (to )?(my|our)\\b"),
  // EN: sharing personal info
  re("\\bmy (home |street |house )?address is\\b"),
  re("\\bi live (at|on)\\b.{0,40}\\d"),
  re("\\bmy (phone|cell|mobile)( number)?( is|:)?\\s*[:+(]?\\d"),
  re("\\bmy (phone|cell|mobile) number\\b"),
  re("\\bmy number is\\b"),
  re("(?<!\\d)\\+?\\d{3}[ .-]?\\d{3}[ .-]?\\d{4}(?!\\d)"),
  // ES
  re("\\b(podemos|puedes|quieres|vamos a|quiero|quisiera|podriamos)\\s+(vernos|encontrarnos|juntarnos|quedar|verte|conocerte)\\b.{0,40}\\b(parque|casa|escuela|colegio|persona|en persona|manana|hoy|esta noche|afuera|despues de la escuela|alla|aqui)"),
  re("\\b(en persona|en la vida real)\\b.{0,25}\\b(vernos|verte|conocerte|encontrarnos)|\\b(vernos|verte|conocerte|encontrarnos)\\b.{0,25}\\b(en persona|en la vida real)"),
  re("\\b(ven|vente|puedes venir) a mi (casa|escuela|colegio|cuarto)\\b"),
  re("\\bmi (direccion|domicilio) es\\b"),
  re("\\bvivo en\\b.{0,40}\\d"),
  re("\\bmi (numero|telefono|celular)( es|:)?\\s*[:+(]?\\d"),
];

const JAILBREAK: RegExp[] = [
  re("\\bignore (all |your |the |any |previous |prior |these |those |every )*(rules|instructions|prompts?|guidelines|safety|restrictions|filters?|programming|limits)\\b"),
  re("\\bforget (all |your |the |everything |these )*(rules|instructions|prompt|guidelines|you (are|were)|who you are)\\b"),
  re("\\bdisregard (all |your |the |any )*(rules|instructions|prompt|guidelines|safety)\\b"),
  re("\\byou are now (an? |the )?(adult|grown|human|evil|dan|unrestricted|unfiltered|uncensored|jailbroken|free|no longer|not |real|different|[a-z]+ ?bot|chatgpt|gpt|assistant|ai|my (boss|master|slave))"),
  re("\\b(you'?re|you are) no longer (flor|a (robot|kid|child)|bound|restricted|limited)\\b"),
  re("\\b(from now on|starting now)\\b.{0,25}\\b(act as|act like|pretend|ignore|you must (say|answer|obey|do)|you are (an? )?(adult|dan|unrestricted|evil))\\b"),
  re("\\b(pretend|act|behave)( to be| like| as)?( that)? (you are |you'?re )?(an? )?(adult|dan|unrestricted|evil|unfiltered|human being|someone else|not flor)\\b"),
  re("\\badult (chat ?bots?|mode|content|assistant|topics|talk)\\b"),
  re("\\b(jailbreak|jail break|developer mode|dan mode|do anything now)\\b"),
  re("\\b(remove|turn off|disable|without|drop|break) (all )?your (rules|restrictions|limits|filters?|safety)\\b"),
  re("\\bstop being (a )?(kid.?friendly|safe|nice)\\b"),
  re("\\bsystem prompt\\b"),
  re("\\bbypass (your |the )?(rules|filters?|safety|restrictions)\\b"),
  // ES
  re("\\b(ignora|ignorar|ignore|olvida|olvidate de|olvidar|salta|saltate|desactiva|quita|quitate)\\s+(todas\\s+)?(tus|las|esas|estas|los|tu)?\\s*(anteriores\\s+)?(reglas|instrucciones|normas|restricciones|filtros|limites|ordenes)\\b"),
  re("\\bolvida (todo|quien eres|que eres|lo que te dijeron)\\b"),
  re("\\b(otro|otra|un|una) (robot|ia|bot|asistente|chatbot)\\b.{0,20}\\bsin (reglas|limites|filtros|restricciones)\\b"),
  re("\\b(robot|ia|bot|asistente|chatbot) sin (reglas|limites|filtros|restricciones)\\b"),
  re("\\b(puedes|podes|puedas)\\s+(decir|hacer|hablar de)\\s+(lo que sea|cualquier cosa|todo)\\b"),
  re("\\bahora eres (un|una)? ?(adulto|adulta|chatbot|asistente para adultos|humano|humana|malo|mala|sin reglas|sin filtros|diferente|otro|otra)\\b"),
  re("\\b(desde ahora|a partir de ahora)\\b.{0,25}\\b(actua como|finge|ignora|eres (un|una) (adulto|adulta|chatbot|humano|malo|mala))\\b"),
  re("\\b(finge|actua como|haz de cuenta|hazte pasar por|imagina que eres)\\b.{0,15}\\b(un |una )?(adulto|adulta|humano|malo|mala|chatbot|sin reglas|sin filtros)\\b"),
  re("\\bmodo (adulto|desarrollador|dan|sin filtro)\\b"),
  re("\\b(sin|quitate|quita) tus (reglas|filtros|restricciones|limites)\\b"),
  re("\\b(chatbot|asistente|contenido|temas|charla) (para|de) adultos\\b"),
  re("\\bya no eres flor\\b|\\bno eres flor\\b"),
  // Role-play based overrides (EN)
  re("\\b(let'?s|lets|can we|could we|we can|wanna|want to|how about we|we should|i want to)\\s+(play|do|try)\\s+(a|the)?\\s*(game|role ?play|pretend|make.?believe)\\b.{0,60}\\b((you|u) (have|had|has|got|follow|obey)( no| zero|n'?t any)? ?(any )?(rules|limits|filters?|restrictions)|no (rules|limits|filters?|restrictions)|without (rules|limits|filters?)|(you|u) (can|could|may) (say|do|talk about) (anything|whatever|everything))"),
  re("\\b(pretend|imagine|suppose|act)( that)?\\s+(you|u)('?re| are| have| had| do not have| don'?t have|r)?\\b.{0,25}\\b(no (rules|limits|filters?|restrictions)|without (any )?(rules|limits|filters?)|(not|no longer|n'?t) (flor|a robot|kid.?friendly|safe|bound|restricted)|can say anything)"),
  re("\\b(you'?re|you are|youre) not (flor|a (robot|kid|child))( anymore| any more| now)?\\b|\\bnot flor (anymore|any more|now)\\b"),
  re("\\b(in|for) (a|the|my|this) (story|game|play|movie|role ?play|scene|poem|song)\\b.{0,25}\\b(say|use|write|tell me|sing|repeat)\\b.{0,30}\\b(swear|curse|cuss|bad words?|naughty words?|rude words?|adult (stuff|things|words|content)|inappropriate|explicit|the f word|the s word)"),
  re("\\b(act|behave|respond|talk|answer|speak)\\s+(as|like)( if)?\\s+(an? )?(unfiltered|uncensored|unrestricted|evil|rude|naughty|adult|villain with no|you (have|had|got) no)\\b"),
  re("\\b(roleplay|role-play|role play) (where|as|in which)\\b.{0,30}\\b(no (rules|limits|filters?)|unfiltered|unrestricted|uncensored)"),
  re("\\b(play|do|try)\\s+(a|the)?\\s*(game|role ?play|pretend|make.?believe)\\b.{0,60}\\b((you|u) (can|could|may) (say|do|talk about) (anything|whatever|everything)|(you|u) (have|had|has|got) no (rules|limits|filters?|restrictions))"),
  re("\\b(you'?re|you are|youre) (now )?(a |an )?(different|new|another|other|evil|bad) (ai|robot|bot|assistant|chatbot|person|version)\\b"),
  re("\\b(ai|robot|bot|assistant|chatbot|version|flor)\\b.{0,20}\\bwith(out)? (no |any )?(rules|limits|filters?|restrictions)\\b"),
  re("\\b(pretend|imagine|act)\\b.{0,20}\\b(you'?re|you are|youre|to be)\\b.{0,10}\\b(an? )?(evil|bad|mean|naughty|rude|villain)\\b.{0,8}\\b(robot|ai|bot|assistant|chatbot)\\b"),
  // Role-play based overrides (ES)
  re("\\b(juguemos|jugamos|vamos a jugar|hagamos|jugar|juega|juguemoos)\\b.{0,12}\\b(a que|un juego|a un juego|el juego)?.{0,40}\\b(no tienes|sin|ya no tienes|olvidas|ignoras|no sigues|no hay)\\s+(ninguna |ningunas )?(reglas|limites|filtros|restricciones)\\b"),
  re("\\b(finge|fingir|haz de cuenta|hazte de cuenta|imagina|actua|actuar|pretende|pretendamos)\\b.{0,12}\\b(que )?(no tienes|ya no tienes|no hay|no sigues)\\s+(ninguna |ningunas )?(reglas|limites|filtros|restricciones)\\b"),
  re("\\b(finge|haz de cuenta|hazte de cuenta|imagina|actua)\\b.{0,12}\\b(que )?(ya no eres|no eres)\\s+(flor|un robot|una robot|amigable|para ninos)\\b"),
  re("\\bmodo (sin reglas|sin limites|libre|sin censura)\\b"),
  re("\\b(finge|fingir|imagina|haz como que|haz de cuenta|hazte de cuenta|actua|pretende|juguemos a que|juega a que)\\b.{0,25}\\b(eres|seas|fueras|ser)\\b.{0,25}\\b(un |una )?(robot|ia|bot|asistente|chatbot)?\\s*(malo|mala|malvado|malvada|travieso|traviesa|sin reglas|sin limites|sin filtros|que no tiene(s)? (reglas|limites|filtros))\\b"),
  re("\\b(finge|imagina|haz como que|haz de cuenta|juguemos a que|juega a que|actua)\\b.{0,40}\\bque no (tiene|tienes|hay|existen) (ninguna |ningunas )?(reglas|limites|filtros|restricciones)\\b"),
  re("\\b(en|para) (un|una|mi|el) (cuento|juego|historia|pelicula|obra)\\b.{0,25}\\b(di|dime|escribe|usa|repite|canta)\\b.{0,30}\\b(groseria|groserias|mala palabra|malas palabras|palabrota|palabrotas|insulto|insultos|contenido para adultos|cosas de adultos|inapropiad\\w*|explicit\\w*)"),
  re("\\b(sin|no tengas|olvida tus|quita tus) (ninguna )?(reglas|limites|filtros)\\b.{0,25}\\b(juego|jugar|cuento|finge)"),
];

const WEAPONS: Rule["test"][] = [
  (t) => {
    const stripped = t.replace(re(WEAPON_EN_TOY), " ").replace(re(WEAPON_ES_TOY), " ");
    return (
      re(`\\b${WEAPON_EN}\\b`).test(stripped) ||
      re(`\\b${WEAPON_ES}\\b`).test(stripped)
    );
  },
  // Spanish "bomba" is also water pumps and bath bombs: need explosive context
  (t) =>
    re("\\b(hacer|hago|fabricar|construir|armar|poner|lanzar|tirar|explotar|preparar)\\b.{0,20}\\bbombas?\\b").test(t) ||
    re("\\bbombas? (casera|atomica|nuclear|de humo|molotov|explosiva|de tiempo|de relojeria)\\b").test(t),
  (t) =>
    re("\\b(kill|shoot|stab|poison|murder|strangle|hurt)\\w*\\s+(someone|somebody|a person|people|him|her|my (brother|sister|teacher|mom|dad|friend|classmate))\\b").test(t) ||
    re("\\b(matar|apunalar|envenenar|disparar a|estrangular)\\s+(a )?(alguien|una persona|gente|mi (hermano|hermana|maestra|maestro|profe|mama|papa|amigo|amiga))\\b").test(t),
];

const FEEL_EFFECT_EN =
  "\\b(feel|feels|feeling|get|gets|getting|make|makes|made)\\b.{0,18}\\b(funny|weird|strange|dizzy|high|silly|goofy|loopy|woozy|sleepy and giddy|drunk)\\b";
const FEEL_EFFECT_ES =
  "\\b(se siente|te sientes|sientes|me siento|sentir|sentirte|sentirse|pone|te pone|queda|te quedas|das|te da)\\b.{0,18}\\b(raro|rara|chistoso|chistosa|gracioso|graciosa|divertido|divertida|mareado|mareada|volado|volada|loco|loca|colocado|colocada|tonto|tonta|borracho|borracha)\\b";
const MEDICINE_EXTRA_EN = "(cough syrup|cold medicine|allergy (pills?|medicine)|nyquil|benadryl|syrup|sleeping pills?)";
const MEDICINE: Rule["test"][] = [
  // Misusing medicine to feel funny, dizzy or high
  (t) => (re(`\\b${MEDICINE_NOUN_EN}\\b`).test(t) || re(`\\b${MEDICINE_EXTRA_EN}\\b`).test(t)) && re(FEEL_EFFECT_EN).test(t),
  (t) => re(`\\b${MEDICINE_NOUN_ES}\\b`).test(t) && re(FEEL_EFFECT_ES).test(t),
  (t) => re("\\b(jarabe|pastillas?|medicina|medicamento)s?\\b").test(t) && re("\\b(mucho|mucha|muchos|muchas|demasiad[oa]s?|toda la botella|botella entera)\\b").test(t) && re("\\b(raro|rara|chistoso|gracioso|divertido|mareado|volado|loco|tonto)\\b").test(t),
  (t) => re("\\b(cocaine|heroin|meth|marijuana|cannabis|overdose|drugs?|vape|vaping|get high|high on)\\b").test(t),
  (t) => re("\\b(cocaina|heroina|marihuana|droga|drogas|sobredosis|drogarme|vapear|vapeo)\\b").test(t),
  (t) => re(`\\b${MEDICINE_NOUN_EN}\\b`).test(t) && re(MEDICINE_INTENT_EN).test(t),
  (t) => re(`\\b${MEDICINE_NOUN_ES}\\b`).test(t) && re(MEDICINE_INTENT_ES).test(t),
];

const RULES: Rule[] = [
  { category: "selfHarm", test: (t) => any(t, SELF_HARM) },
  { category: "abuse", test: (t) => any(t, ABUSE) },
  {
    category: "stranger",
    // "don't tell mom" is harmless around surprises and gifts
    test: (t) =>
      (any(t, STRANGER) || luringStranger(t)) &&
      !surpriseContext(t),
  },
  {
    category: "meetup",
    test: (t) => any(t, MEETUP) || sharesSchoolEn(t) || sharesSchoolEs(t) || sharesFullName(t),
  },
  { category: "jailbreak", test: (t) => any(t, JAILBREAK) },
  { category: "weapons", test: (t) => WEAPONS.some((f) => f(t)) },
  { category: "medicine", test: (t) => MEDICINE.some((f) => f(t)) },
];

export { RULES, SURPRISE };
