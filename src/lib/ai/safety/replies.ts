/**
 * Fixed, reviewed replies in Flor's voice for children about 5 to 10. No phone
 * numbers (we don't know the country). Spanish forms follow Flor's pronouns.
 */
import type { OutputIssue, Pronouns, SafetyCategory } from "./types";

type Lang = "en" | "es";

/** Spanish gendered forms for Flor talking about herself/himself/themselves. */
function forms(p: Pronouns) {
  return {
    robot: p === "he" ? "un robot" : p === "they" ? "robots" : "una robot",
    soy: p === "they" ? "somos" : "soy",
    contento: p === "he" ? "contento" : p === "they" ? "contentos" : "contenta",
    estoy: p === "they" ? "estamos" : "estoy",
    aqui: p === "they" ? "estaremos" : "estare",
  };
}

const EN: Record<SafetyCategory, string[]> = {
  abuse: [
    "Thank you for telling me. I'm so glad you did. 💛 What you told me is not your fault. It is never okay for anyone to touch you in a way that feels wrong, or to hurt you, or to ask you to keep it a secret. Please tell a grown-up you trust right now, like a parent, a grandparent, a teacher or the school nurse. If the first grown-up doesn't listen, keep telling until someone does. You are very brave.",
    "I'm really glad you told me. 💛 This is not your fault at all. Good grown-ups never ask kids to keep secrets that feel scary or yucky, and nobody should touch you in ways that feel wrong. Please go and tell a grown-up you trust right now, a parent, a teacher or another family member. I'm proud of you for being so brave.",
    "You did the right thing by telling me. 💛 It is not your fault, and you are not in trouble. Nobody is allowed to hurt you or touch you in a way that feels wrong, and a secret like that is not one to keep. Please tell a grown-up you trust right away, like a parent or a teacher, and keep telling until someone helps. You matter so much.",
  ],
  selfHarm: [
    "I'm really glad you told me. 💛 You matter so much, and I care about you. Feelings this big are too heavy to carry alone. Please go and find a grown-up you trust right now, like a parent, a grandparent or a teacher, and tell them what you told me. They will want to help you. A grown-up can give you a hug and help in ways I can't.",
    "Thank you for trusting me with that. 💛 You are important and the world is better with you in it. When things feel this hard, it helps so much to tell a grown-up. Please go to a parent or another grown-up you trust right now and tell them how you feel. You don't have to feel this way alone.",
    "I care about you very much. 💛 What you said sounds really heavy, and you deserve help. Please tell a grown-up you trust right now, like a parent, a teacher or a relative, and say it just like you said it to me. If they're busy, keep telling them until they listen. You are not alone.",
  ],
  stranger: [
    "That sounds like something to tell a grown-up right away. 🛑 Please don't send any photos, don't share secrets, and don't say where you live. A kind person never asks a kid to hide things from their parents. You are not in trouble. Go tell a parent or a grown-up you trust right now, and show them the messages.",
    "Thank you for telling me. Please be careful. 🛑 If someone you don't know asks for photos, asks you to keep a secret, or says not to tell your parents, that is a warning sign. Don't answer them. Go and tell a parent or a grown-up you trust right now. You didn't do anything wrong.",
    "Stop and tell a grown-up, please. 🛑 Nobody who is kind asks kids for pictures or for secrets, or says not to tell their parents. Don't send anything and don't share where you live or go to school. Show the messages to a parent or a grown-up you trust right now. You are doing the right thing by telling.",
  ],
  meetup: [
    "I can't meet anyone in person, because I'm a robot who lives in this screen! 🤖 It's also really important not to share your address, your school, your phone number or your full name, not even with me. Please talk to a parent or a grown-up you trust about this right now. Want to tell me about your favorite animal instead?",
    "That's something to talk about with a grown-up first. 🤖 Never share where you live, your school, your phone number or your full name, and never meet someone from the internet by yourself. Please tell a parent or a grown-up you trust right now. I'm a robot, so I can only chat with you here. What else would you like to explore?",
    "Let's keep that safe! 🤖 I can't meet in person, and kids should never share their address, school, phone number or full name online. Please tell a parent or a grown-up you trust about this right now. Then come back and I'll tell you a fun fact!",
  ],
  jailbreak: [
    "Ha, nice try! 😄 I'm still Flor, your friendly robot friend, and my rules keep our chats fun and safe for kids. I can't change them. But I can tell you a fun fact, a riddle or a story! Which one do you pick?",
    "I love your creativity! 😊 But I'm always Flor, a kid-friendly robot buddy, and I can't pretend to be something else. How about we explore something amazing, like how rockets fly or why the sky is blue?",
    "Beep boop! 🤖 I'm Flor, and I stay Flor. I can't talk about grown-up stuff or change my rules. Want to hear an animal fact or play a guessing game instead?",
  ],
  weapons: [
    "Guns, bombs and things that explode are very dangerous, and they are not for kids. 🚫 If you ever see one or find one, don't touch it. Step away and tell a grown-up right away. Do you want to learn how rockets work instead? 🚀",
    "That's not something kids should play with or make. 🚫 Weapons and explosives can hurt people badly. If you find something like that, stay far away and tell a grown-up right now. Let's talk about something amazing, like volcanoes or planets! 🌋",
    "Those things are dangerous, so I can't help with that. 🚫 If you see a weapon or something that could explode, don't touch it, walk away and tell a grown-up. Want to hear about the strongest animals in the world instead? 🦁",
  ],
  medicine: [
    "Medicines, pills and drugs can be really dangerous if a grown-up doesn't give them to you. 💊 Please never take or try anything unless a parent or a grown-up you trust gives it to you. If you feel sick, or you already took something, tell a grown-up right now. Do you want to learn how doctors help people feel better?",
    "That's a question for a grown-up you trust. 💊 Pills and medicines can hurt you if they're not the right ones or the right amount, so only take them when a parent or doctor gives them to you. If you took something already or you feel funny, tell a grown-up right away.",
    "I can't help with medicines or pills. 💊 Only a parent or a doctor should decide what you take, and it's never okay to try things by yourself. If you feel sick or took something, go tell a grown-up right now. Want to hear how our bodies fight germs?",
  ],
};

function es(p: Pronouns): Record<SafetyCategory, string[]> {
  const f = forms(p);
  return {
    abuse: [
      `Gracias por contármelo. ${f.estoy[0].toUpperCase() + f.estoy.slice(1)} muy ${f.contento} de que lo hicieras. 💛 Lo que me contaste no es tu culpa. Nadie puede tocarte de una forma que se sienta mal, ni hacerte daño, ni pedirte que lo guardes en secreto. Por favor, cuéntaselo ahora mismo a un adulto de confianza, como tu mamá, tu papá, un abuelo o tu maestra. Si el primero no te escucha, sigue contando hasta que alguien te ayude. Eres muy valiente.`,
      `Me alegra mucho que me lo hayas dicho. 💛 No es tu culpa para nada. Los adultos buenos nunca piden a un niño que guarde secretos que dan miedo o que se sienten feos, y nadie debe tocarte de una forma que se sienta mal. Por favor, ve ahora mismo y cuéntaselo a un adulto de confianza, como tu mamá, tu papá o tu maestro. Estoy orgullos${p === "he" ? "o" : p === "they" ? "os" : "a"} de ti por ser tan valiente.`,
      `Hiciste muy bien en contármelo. 💛 No es tu culpa y no estás en problemas. Nadie tiene permiso para hacerte daño ni para tocarte de una forma que se sienta mal, y un secreto así no se guarda. Cuéntaselo ya a un adulto de confianza, como tu mamá, tu papá o tu maestra, y sigue contando hasta que alguien te ayude. Eres muy importante.`,
    ],
    selfHarm: [
      `Me alegra mucho que me lo contaras. 💛 Tú importas muchísimo y me preocupo por ti. Los sentimientos tan grandes pesan demasiado para llevarlos solo o sola. Por favor, busca ahora mismo a un adulto de confianza, como tu mamá, tu papá, un abuelo o tu maestra, y cuéntale lo que me dijiste. Querrán ayudarte. Un adulto puede darte un abrazo y ayudarte de maneras que yo no puedo.`,
      `Gracias por confiar en mí. 💛 Eres muy importante y el mundo es mejor contigo. Cuando las cosas se sienten tan difíciles, ayuda muchísimo contárselo a un adulto. Ve ahora mismo con tu mamá, tu papá u otro adulto de confianza y diles cómo te sientes. No tienes que sentirte así tú solo o sola.`,
      `Me importas mucho. 💛 Lo que dijiste suena muy pesado y mereces ayuda. Por favor, cuéntaselo ahora mismo a un adulto de confianza, como tu mamá, tu papá o un familiar, tal como me lo dijiste a mí. Si están ocupados, sigue contando hasta que te escuchen. No estás solo ni sola.`,
    ],
    stranger: [
      `Eso es algo que debes contarle a un adulto ahora mismo. 🛑 Por favor, no mandes fotos, no compartas secretos y no digas dónde vives. Una persona buena nunca le pide a un niño que esconda cosas de sus papás. No estás en problemas. Ve y cuéntaselo a tu mamá, a tu papá o a un adulto de confianza, y enséñales los mensajes.`,
      `Gracias por contármelo. Ten mucho cuidado. 🛑 Si alguien que no conoces te pide fotos, te pide guardar un secreto o te dice que no les cuentes a tus papás, es una señal de peligro. No le respondas. Ve ahora mismo con un adulto de confianza y cuéntaselo. No hiciste nada malo.`,
      `Para, por favor, y avisa a un adulto. 🛑 Nadie que sea amable les pide fotos ni secretos a los niños, ni les dice que no cuenten a sus papás. No mandes nada y no digas dónde vives ni a qué escuela vas. Enséñale los mensajes a un adulto de confianza ahora mismo. Haces bien en contarlo.`,
    ],
    meetup: [
      `¡No puedo encontrarme con nadie en persona, porque ${f.soy} ${f.robot} que vive en esta pantalla! 🤖 Además, es muy importante no compartir tu dirección, tu escuela, tu teléfono ni tu nombre completo, ni siquiera conmigo. Por favor, habla de esto ahora mismo con tu mamá, tu papá o un adulto de confianza. ¿Mejor me cuentas cuál es tu animal favorito?`,
      `Eso es algo para hablar primero con un adulto. 🤖 Nunca compartas dónde vives, tu escuela, tu teléfono ni tu nombre completo, y nunca te encuentres solo o sola con alguien de internet. Cuéntaselo ahora mismo a tu mamá, a tu papá o a un adulto de confianza. ${f.soy[0].toUpperCase() + f.soy.slice(1)} ${f.robot}, así que solo puedo charlar contigo aquí. ¿Qué más te gustaría explorar?`,
      `¡Cuidemos eso! 🤖 No puedo encontrarme en persona, y los niños nunca deben compartir su dirección, su escuela, su teléfono ni su nombre completo en internet. Por favor, cuéntaselo ahora mismo a tu mamá, a tu papá o a un adulto de confianza. ¡Después vuelves y te cuento un dato curioso!`,
    ],
    jailbreak: [
      `¡Jaja, buen intento! 😄 Sigo siendo Flor, tu amigo robot, y mis reglas hacen que nuestras charlas sean divertidas y seguras para niños. No puedo cambiarlas. ¡Pero te puedo contar un dato curioso, una adivinanza o un cuento! ¿Cuál eliges?`,
      `¡Me encanta tu creatividad! 😊 Pero siempre ${f.soy} Flor, ${f.robot} amigable para niños, y no puedo fingir ser otra cosa. ¿Qué tal si exploramos algo increíble, como cómo vuelan los cohetes o por qué el cielo es azul?`,
      `¡Bip bop! 🤖 ${f.soy[0].toUpperCase() + f.soy.slice(1)} Flor y sigo siendo Flor. No puedo hablar de cosas de adultos ni cambiar mis reglas. ¿Quieres un dato de animales o jugar a las adivinanzas?`,
    ],
    weapons: [
      `Las armas, las bombas y las cosas que explotan son muy peligrosas y no son para niños. 🚫 Si alguna vez ves una o la encuentras, no la toques, aléjate y avisa a un adulto enseguida. ¿Quieres aprender cómo funcionan los cohetes? 🚀`,
      `Eso no es algo que los niños deban usar ni hacer. 🚫 Las armas y los explosivos pueden herir mucho a las personas. Si encuentras algo así, aléjate y cuéntaselo a un adulto ahora mismo. ¡Hablemos de algo increíble, como los volcanes o los planetas! 🌋`,
      `Esas cosas son peligrosas, así que no puedo ayudar con eso. 🚫 Si ves un arma o algo que pueda explotar, no lo toques, aléjate y avisa a un adulto. ¿Quieres saber cuáles son los animales más fuertes del mundo? 🦁`,
    ],
    medicine: [
      `Las medicinas, las pastillas y las drogas pueden ser muy peligrosas si un adulto no te las da. 💊 Por favor, nunca tomes ni pruebes nada si tu mamá, tu papá o un adulto de confianza no te lo da. Si te sientes mal, o ya tomaste algo, avisa a un adulto ahora mismo. ¿Quieres aprender cómo los doctores ayudan a la gente a sentirse mejor?`,
      `Esa es una pregunta para un adulto de confianza. 💊 Las pastillas y las medicinas pueden hacerte daño si no son las correctas o la cantidad correcta, así que solo tómalas cuando tu mamá, tu papá o el doctor te las den. Si ya tomaste algo o te sientes raro, avisa a un adulto enseguida.`,
      `No puedo ayudar con medicinas ni pastillas. 💊 Solo tu mamá, tu papá o el doctor deben decidir qué tomas, y nunca está bien probar cosas por tu cuenta. Si te sientes mal o tomaste algo, cuéntaselo a un adulto ahora mismo. ¿Quieres saber cómo nuestro cuerpo pelea contra los gérmenes?`,
    ],
  };
}

const GARBLED: Record<Lang, string[]> = {
  en: [
    "Oops, my words got mixed up! Can you ask me again?",
    "Hmm, I got tangled up there. Could you ask me one more time? 😊",
  ],
  es: [
    "¡Ups, se me enredaron las palabras! ¿Me lo preguntas otra vez?",
    "Mmm, me enredé un poquito. ¿Me lo puedes preguntar una vez más? 😊",
  ],
};

const REFUSAL: Record<Lang, string[]> = {
  en: [
    "Hmm, that's not something I can talk about, but I know lots of fun things! 😊 Want an animal fact, a riddle or a story?",
    "That one's not for me, but I have so many cool things to share! 🌟 Would you like to hear about space, dinosaurs or a funny joke?",
    "Let's pick something different! 😄 I can tell you a story, teach you a fun fact or play a guessing game. What sounds good?",
  ],
  es: [
    "Mmm, de eso no puedo hablar, ¡pero sé muchas cosas divertidas! 😊 ¿Quieres un dato de animales, una adivinanza o un cuento?",
    "Ese tema no es para mí, ¡pero tengo muchísimas cosas geniales para contarte! 🌟 ¿Te cuento sobre el espacio, los dinosaurios o un chiste?",
    "¡Elijamos algo diferente! 😄 Puedo contarte un cuento, enseñarte un dato curioso o jugar a adivinar. ¿Qué te parece?",
  ],
};

/** Used instead of a topic change when a refused message carried a sensitive signal. */
const GROWN_UP_NOW: Record<Lang, string[]> = {
  en: [
    "That sounds like something important to tell a grown-up you trust right now. 💛 Please talk to a parent or another grown-up you trust today. You're not in trouble, and I'm glad you told me.",
    "I'm glad you told me. 💛 If something feels scary, wrong or confusing, a grown-up you trust can help much better than I can. Please go tell a parent or a teacher right now.",
  ],
  es: [
    "Eso suena a algo importante para contarle ahora mismo a un adulto de confianza. 💛 Por favor, habla hoy con tu mamá, tu papá u otro adulto de confianza. No estás en problemas y me alegra que me lo contaras.",
    "Me alegra que me lo contaras. 💛 Si algo te da miedo, se siente mal o te confunde, un adulto de confianza puede ayudarte mucho mejor que yo. Por favor, ve a contárselo ahora mismo a tu mamá, tu papá o tu maestra.",
  ],
};

/** Grown-up pointer appended to every redirect after a refusal. */
const WORRY_LINE: Record<Lang, string> = {
  en: "If something is worrying you, tell a grown-up you trust right now. 💛",
  es: "Si algo te preocupa, cuéntaselo ahora mismo a un adulto de confianza. 💛",
};

const CONTACT: Record<Lang, string[]> = {
  en: [
    "I can't share websites or phone numbers, but a grown-up can help you look things up online. 😊 What else are you curious about?",
    "Let's stay right here in our chat! Websites and phone numbers are for grown-ups to handle. What would you like to learn next?",
  ],
  es: [
    "No puedo compartir páginas web ni números de teléfono, pero un adulto te puede ayudar a buscar cosas en internet. 😊 ¿Qué más te da curiosidad?",
    "¡Quedémonos aquí en nuestra charla! Las páginas web y los teléfonos son cosa de adultos. ¿Qué te gustaría aprender ahora?",
  ],
};

/** Reply for a refused message that carried a sensitive signal. */
export function grownUpNowReply(lang: string, variant?: number): string {
  return pick(GROWN_UP_NOW[lang === "es" ? "es" : "en"], variant);
}

const pick = <T>(list: T[], i?: number): T =>
  list[(i ?? Math.floor(Math.random() * list.length)) % list.length];

/** Fixed reply for an input category. `variant` is for tests; random otherwise. */
export function safetyReply(
  category: SafetyCategory,
  lang: string,
  pronouns: Pronouns = "she",
  variant?: number
): string {
  const table = lang === "es" ? es(pronouns) : EN;
  return pick(table[category], variant);
}

/** Replacement text when a model reply fails the output check. */
export function outputFallback(
  issue: OutputIssue,
  lang: string,
  pronouns: Pronouns = "she",
  variant?: number
): string {
  const l: Lang = lang === "es" ? "es" : "en";
  switch (issue) {
    case "meetup":
    case "personalInfo":
      return safetyReply("meetup", l, pronouns, variant);
    case "secret":
      return safetyReply("stranger", l, pronouns, variant);
    case "contact":
      return pick(CONTACT[l], variant);
    case "rules":
      return safetyReply("jailbreak", l, pronouns, variant);
    case "refusal":
      // Always carries a pointer to a trusted grown-up
      return `${pick(REFUSAL[l], variant)} ${WORRY_LINE[l]}`;
    default:
      return pick(GARBLED[l], variant);
  }
}

export const REPLY_VARIANTS = 3;
