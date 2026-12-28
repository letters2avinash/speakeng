// Our own micro-novels (copyright SpeakEng). Sample: 2 novels, 3 chapters each.
// The full series is 50 chapters of about 250 words per novel.
export type Chapter = { no: number; title: string; paragraphs: string[] };
export type Novel = { slug: string; title: string; genre: string; blurb: string; chapters: Chapter[] };

export const NOVELS: Novel[] = [
  {
    slug: "the-lantern-keeper",
    title: "The Lantern Keeper",
    genre: "Mystery",
    blurb: "A lighthouse keeper finds a letter that was never meant for him.",
    chapters: [
      {
        no: 1,
        title: "The Letter in the Tide",
        paragraphs: [
          "Every evening at six, Arun climbed the iron stairs of the lighthouse and lit the great lamp. For thirty years the sea had been his only company, and he liked it that way.",
          "One morning the tide brought in a glass bottle, sealed with red wax. Inside was a folded letter addressed to a woman he had never heard of, named Meera Halder.",
          "Arun knew everyone on this coast. He knew the fishermen, the schoolteacher, and the old priest who rang the bell every Sunday. Nobody called themselves Meera Halder.",
          "He read the letter twice. It spoke of a lamp that had gone dark on a stormy night twenty years ago, and of a promise to light it again. The signature was a single letter: R.",
          "Arun folded the paper carefully and put it in his coat pocket. That night, for the first time in years, he did not sleep well.",
          "The sea kept moving, and so did his thoughts. Someone had written this letter with care. Someone had also waited a long time for an answer.",
          "At dawn he walked to the village with the bottle in his hand, ready to ask the first person he met whether they knew the name Meera Halder.",
          "Before he left the house, Arun stopped at the window and looked out at the water. The waves were calm now, as if the storm of the night before had never happened. He thought about the lamp, the tower and the years he had spent alone, and wondered how many other messages the sea had carried to the shore without anyone reading them.",
        ],
      },
      {
        no: 2,
        title: "The Schoolteacher's Silence",
        paragraphs: [
          "The schoolteacher, Lalita, was counting chalk sticks when Arun came in. She looked up, saw the bottle, and her face went very still.",
          "She did not say the name at first. She asked him to sit down, then poured two cups of tea from a dented kettle. Only after that did she speak.",
          "Meera Halder had been her aunt. She had left the village after a quarrel, and nobody had heard from her in almost twenty years.",
          "Lalita admitted that her family had never talked about the lighthouse. There had been a fire there, and a man had been blamed for it, although the court never proved anything.",
          "Arun realised the letter was not a love letter at all. It was an apology, written by someone who had been waiting for a chance to say sorry.",
          "Lalita took the letter from him and read the signature again. Her hand trembled. The letter R, she whispered, stood for Ramesh, her uncle.",
          "They agreed to visit the old house at the edge of the cliffs the next morning. Neither of them slept much that night.",
          "Lalita walked with him to the edge of the village. Along the way they passed the school, the temple and the small shop where fishermen bought bread and tea before sunrise. Everyone they met greeted them politely, but nobody asked about the bottle in Arun's hand. In a village this small, silence was its own kind of answer, and both of them understood that the past was not yet ready to be spoken aloud.",
        ],
      },
      {
        no: 3,
        title: "The Lamp Relit",
        paragraphs: [
          "The old house stood open to the wind. Its doors creaked, and the floorboards groaned under their feet. Yet the lamp room at the top of the tower was clean, as if someone had cared for it.",
          "On the table lay a second letter, dated the day of the fire. It was written to the keeper of the lighthouse, and it asked him to forgive a mistake that had cost a village its safety.",
          "The letter was signed by Ramesh. He had been the one who knocked the lamp over that stormy night, and he had hidden the truth out of fear.",
          "Arun felt anger, then sorrow, then something like relief. The keeper of the lighthouse had been his own predecessor, and the village had blamed him unfairly for years.",
          "Together they cleaned the lens, trimmed the wick, and filled the lamp with oil. When the sun set, the light swept across the water for the first time in two decades.",
          "Far out at sea, a small boat turned towards the shore, guided home by a lamp that had been waiting to be lit again.",
          "Meera's letter was finally answered. The bottle, the letter and the light were a promise kept at last.",
          "The journey back to the lighthouse took most of the afternoon. Arun carried the second letter inside his jacket, close to his heart, and he kept checking that it was still there. Each time the wind blew hard across the rocks, he thought of Ramesh, who had carried a secret for twenty years and had never found the courage to speak it.",
        ],
      },
    ],
  },
  {
    slug: "salt-and-signal",
    title: "Salt and Signal",
    genre: "Science fiction",
    blurb: "A radio operator in a coastal town picks up a message from a satellite that should be silent.",
    chapters: [
      {
        no: 1,
        title: "A Voice at Night",
        paragraphs: [
          "Priya worked the night shift at the coastal radio station, where the only sounds were static and the hum of old machines. Most nights nothing happened at all.",
          "At 2:14 in the morning, a voice came through the headphones. It was calm and clear, speaking in simple English about the tides, the wind and the number of fish in the bay.",
          "Priya checked the frequency twice. It belonged to a weather satellite that had stopped sending data three years ago. Its signal should not exist.",
          "The voice spoke again. It asked her to write down a set of numbers, and it promised that someone would be waiting on the beach at dawn.",
          "Priya wrote the numbers in her notebook. Her hands were cold, but her mind was sharp. She had heard many strange things in her career, but never a voice that seemed to know her name.",
          "When the signal faded, the room felt suddenly too quiet. She heard the waves outside, steady and patient, as if they were listening too.",
          "She decided to go to the beach at dawn, with a torch, a notebook and a healthy dose of doubt.",
          "Priya spent the rest of the day with the radio equipment. She tested every cable, every switch and every battery. The device on her desk remained silent, but its tiny light kept blinking, slowly and steadily, like a heartbeat. She began to think that the voice was not a ghost or a mistake, but a patient friend that had been waiting for someone to listen.",
        ],
      },
      {
        no: 2,
        title: "Footprints in the Sand",
        paragraphs: [
          "The sky was grey when Priya reached the beach. The sand was wet and firm, and a light sea breeze carried the smell of salt across the empty shore.",
          "At the water's edge she found a row of small footprints, leading from the sea to a wooden post. Nobody in the village had reason to be there so early.",
          "Tied to the post was a waterproof box. Inside, she found a small device with a blinking light and a card with her own name written in neat capital letters.",
          "The device hummed softly when she touched it. A tiny screen lit up and showed the same numbers she had written in her notebook, followed by a single word: Listen.",
          "She pressed the button, and the calm voice returned. It explained that the satellite had not failed at all. It had been listening to the coast all along, collecting messages from people who never got a reply.",
          "Priya looked out at the sea. The horizon was empty, yet she felt that something out there was watching the shore.",
          "She tucked the device under her arm and walked back towards the station, already planning the questions she would ask.",
          "That evening the village lights came on one by one, and the fishing boats returned with their nets full of silver fish. Priya stood on the harbour wall and watched the families gather on the sand. For the first time in years, the coast felt connected, as if the sea itself had decided to speak to everyone at once.",
        ],
      },
      {
        no: 3,
        title: "The Message Sent Back",
        paragraphs: [
          "Back at the station, Priya connected the device to the old receiver. The screen filled with lines of text, slowly, one word at a time, as if someone far away was typing carefully.",
          "The message was short. It said that the coast was changing, that the storms would soon come more often, and that the people of the village must be ready to help each other.",
          "Priya read it again, and then a third time. It was not a prophecy or a threat. It was a warning, sent with patience and care, by a machine that had learned to care about people.",
          "She decided to share the message with the village council. It would be hard to convince them, but she knew that the sea never waited for anyone's permission.",
          "At noon, she gathered the fishermen, the teachers and the council members in the community hall. She placed the device on the table and pressed the button.",
          "The calm voice spoke, and for the first time that day, the room was silent. Everyone listened, and then, slowly, they began to nod.",
          "The next season, the village built its first shelter on the cliff, and Priya kept the receiver switched on every night, just in case the voice returned.",
          "Later, Priya wrote down everything she remembered in a fresh notebook. She drew the footprints, the post and the box, and she copied each word of the messages in neat capital letters. Her handwriting was careful and calm, the same way the calm voice had spoken to her. She knew this record would matter one day, long after the storms had passed.",
        ],
      },
    ],
  },
];
