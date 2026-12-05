type NewsArticle = {
  slug: string;
  title: string;
  introduction: string;
  publishedAt: string;
  sections: { title: string; text: string }[];
  sources?: { label: string; url: string }[];
};

export const articles: NewsArticle[] = [
  {
    slug: 'sa-lyckas-du-med-din-namninsamling-5-enkla-steg',
    title: 'Så lyckas du med din namninsamling – 5 enkla steg',
    introduction: 'Samla stöd för din fråga, engagera människor och få beslutsfattare att lyssna.',
    publishedAt: '2025-04-24',
    sections: [
      {
        title: '1. Bestäm vad du vill förändra',
        text: 'Skriv en kort rubrik som förklarar vad du vill uppnå. Beskriv varför frågan är angelägen och vem som kan fatta beslut. Använd ett enkelt språk och överväg en översättning om du vill nå fler.',
      },
      {
        title: '2. Börja i dina egna nätverk',
        text: 'Dela länken i sociala medier. Berätta i ett personligt mejl eller meddelande varför du engagerar dig och be mottagaren att skriva under. Tipsa journalister, bloggare eller andra som redan når personer som bryr sig om frågan.',
      },
      {
        title: '3. Samla dem som vill göra mer',
        text: 'Använd en grupp eller ett nyhetsbrev för att berätta hur arbetet går. Bjud in till möten, demonstrationer eller andra aktiviteter där undertecknarna kan bidra.',
      },
      {
        title: '4. Planera överlämningen',
        text: 'Boka ett möte med den som kan fatta beslut. Använd exempelvis skyltar för att visa vad som står på spel. Dela bilder eller en film från överlämningen med dem som har skrivit under.',
      },
      {
        title: '5. Bygg vidare på stödet',
        text: 'Berätta vad som händer efter överlämningen och om beslutsfattaren har svarat. Bjud in dem som stöttat namninsamlingen att delta i nästa steg.',
      },
    ],
  },
  {
    slug: 'skatt-vid-donationer-sa-sager-skatteverkets-regler',
    title: 'Skatt vid donationer – Så säger Skatteverkets regler!',
    introduction: 'Vad räknas som en gåva, och när kan den som ger pengar få skattereduktion?',
    publishedAt: '2025-04-24',
    sections: [
      {
        title: 'Gåva eller betalning',
        text: 'En gåva är en frivillig överföring av något av värde, med avsikt att gynna mottagaren. En verklig gåva är i regel skattefri för mottagaren enligt 8 kap. 2 § inkomstskattelagen. Det kan även gälla en gåva till en näringsverksamhet eller stiftelse. Ersättning för arbete eller annan motprestation kan däremot beskattas.',
      },
      {
        title: 'Skattereduktion för privatpersoner',
        text: 'Givaren ska ha fyllt 18 år vid årets slut och uppfylla reglerna om skattskyldighet. Penninggåvan ska avse social hjälpverksamhet eller vetenskaplig forskning och lämnas till en godkänd mottagare. Minst 200 kronor per tillfälle och minst 2 000 kronor under året krävs.',
      },
      {
        title: 'Kontrollera mottagaren och underlaget',
        text: 'Stiftelser, ideella föreningar, trossamfund och utländska motsvarigheter kan finnas bland Skatteverkets godkända mottagare. Privatpersoner kan få 25 procent av gåvounderlaget i skattereduktion, högst 3 000 kronor per år. Lämna personnummer till mottagaren så att kontrolluppgiften kan ligga till grund för deklarationen.',
      },
      {
        title: 'Gåvor från juridiska personer från 2026',
        text: 'Från kalenderåret 2026 kan även vissa juridiska personer få skattereduktion för gåvor. Företag och andra juridiska personer omfattas av egna villkor och begär själva reduktionen i deklarationen.',
      },
    ],
    sources: [
      { label: 'Skatteverket om gåvor från privatpersoner', url: 'https://www.skatteverket.se/privat/skatter/arbeteochinkomst/skattereduktioner/skattereduktionforgavor.4.5fc8c94513259a4ba1d800064144.html' },
      { label: 'Skatteverket om gåvor från juridiska personer', url: 'https://www.skatteverket.se/foretag/skatterochavdrag/skattereduktionforgavorfranjuridiskapersoner.4.1522bf3f19aea8075ba3df3.html' },
    ],
  },
];
