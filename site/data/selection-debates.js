// Ordered daily rotation. Keep IDs and published positions stable.
// The original six prompts remain at the start of the rotation.
export const SELECTION_DEBATES = [
  {
    "id": "spin",
    "question": "One spinner for a turning fifth-day pitch: who makes your XI?",
    "choices": [
      {
        "name": "Shane Warne",
        "country_role": "AUS · Leg-spin"
      },
      {
        "name": "Muttiah Muralitharan",
        "country_role": "SL · Off-spin"
      }
    ]
  },
  {
    "id": "pace",
    "question": "New ball at Lord's: which seamer would you select?",
    "choices": [
      {
        "name": "Glenn McGrath",
        "country_role": "AUS · Right-arm pace"
      },
      {
        "name": "James Anderson",
        "country_role": "ENG · Right-arm pace"
      }
    ]
  },
  {
    "id": "keeper",
    "question": "Which wicketkeeper-batter would you want chasing 280 in an ODI?",
    "choices": [
      {
        "name": "Adam Gilchrist",
        "country_role": "AUS · Wicketkeeper"
      },
      {
        "name": "MS Dhoni",
        "country_role": "IND · Wicketkeeper"
      }
    ]
  },
  {
    "id": "allround",
    "question": "One all-rounder to balance your historic Test XI?",
    "choices": [
      {
        "name": "Ian Botham",
        "country_role": "ENG · All-rounder"
      },
      {
        "name": "Kapil Dev",
        "country_role": "IND · All-rounder"
      }
    ]
  },
  {
    "id": "batter",
    "question": "Which batter would you pick to rescue a Test innings?",
    "choices": [
      {
        "name": "Brian Lara",
        "country_role": "WI · Left-hand batter"
      },
      {
        "name": "Steve Smith",
        "country_role": "AUS · Right-hand batter"
      }
    ]
  },
  {
    "id": "odi",
    "question": "Protect the last five overs of an ODI: who gets the ball?",
    "choices": [
      {
        "name": "Wasim Akram",
        "country_role": "PAK · Left-arm pace"
      },
      {
        "name": "Lasith Malinga",
        "country_role": "SL · Right-arm pace"
      }
    ]
  },
  {
    "id": "test-left-hand-openers",
    "question": "The first hour at Lord's is cloudy and the ball is moving. Which left-handed opener would you back to get through it?",
    "choices": [
      {
        "name": "Alastair Cook",
        "country_role": "ENG · Test opener"
      },
      {
        "name": "Mark Taylor",
        "country_role": "AUS · Test opener"
      }
    ]
  },
  {
    "id": "odi-attacking-openers",
    "question": "You want to cash in while only two fielders can stand outside the circle. Which ODI opener gets the first ball?",
    "choices": [
      {
        "name": "Virender Sehwag",
        "country_role": "IND · ODI opener"
      },
      {
        "name": "Sanath Jayasuriya",
        "country_role": "SL · ODI opener"
      }
    ]
  },
  {
    "id": "test-reverse-swing",
    "question": "The ball is 65 overs old and starting to reverse. Who gets a short spell at two set Test batters?",
    "choices": [
      {
        "name": "Dale Steyn",
        "country_role": "SA · Right-arm pace"
      },
      {
        "name": "Waqar Younis",
        "country_role": "PAK · Right-arm pace"
      }
    ]
  },
  {
    "id": "wodi-keeping-to-spin",
    "question": "A turning pitch and a tight finish in a women's ODI. Which keeper would you trust to take a sharp stumping?",
    "choices": [
      {
        "name": "Sarah Taylor",
        "country_role": "ENG · Wicketkeeper"
      },
      {
        "name": "Alyssa Healy",
        "country_role": "AUS · Wicketkeeper"
      }
    ]
  },
  {
    "id": "test-spin-allrounders",
    "question": "You can fit only one left-arm spin all-rounder into your Test XI on a dry pitch. Who bats at seven?",
    "choices": [
      {
        "name": "Ravindra Jadeja",
        "country_role": "IND · Spin all-rounder"
      },
      {
        "name": "Shakib Al Hasan",
        "country_role": "BAN · Spin all-rounder"
      }
    ]
  },
  {
    "id": "odi-century-openers",
    "question": "You're chasing 320 in an ODI and need an opener who can make a big hundred. Who starts the chase?",
    "choices": [
      {
        "name": "Sachin Tendulkar",
        "country_role": "IND · ODI opener"
      },
      {
        "name": "Rohit Sharma",
        "country_role": "IND · ODI opener"
      }
    ]
  },
  {
    "id": "test-innings-rebuild",
    "question": "Your side is 38 for 2 on the first morning of a Test. Who would you send in to rebuild?",
    "choices": [
      {
        "name": "Joe Root",
        "country_role": "ENG · Top-order batter"
      },
      {
        "name": "Kane Williamson",
        "country_role": "NZ · Top-order batter"
      }
    ]
  },
  {
    "id": "odi-left-arm-new-ball",
    "question": "Under lights in an ODI, the ball is swinging and both openers are right-handed. Who takes the new ball?",
    "choices": [
      {
        "name": "Mitchell Starc",
        "country_role": "AUS · Left-arm pace"
      },
      {
        "name": "Trent Boult",
        "country_role": "NZ · Left-arm pace"
      }
    ]
  },
  {
    "id": "test-bowling-allrounders",
    "question": "Which bowling all-rounder would you pick to lead a Test attack and give the tail some runs?",
    "choices": [
      {
        "name": "Imran Khan",
        "country_role": "PAK · Seam all-rounder"
      },
      {
        "name": "Richard Hadlee",
        "country_role": "NZ · Seam all-rounder"
      }
    ]
  },
  {
    "id": "wodi-chase-anchor",
    "question": "Your team needs 260 in a women's World Cup semifinal. Which batter would you want to pace the chase?",
    "choices": [
      {
        "name": "Meg Lanning",
        "country_role": "AUS · Top-order batter"
      },
      {
        "name": "Mithali Raj",
        "country_role": "IND · Top-order batter"
      }
    ]
  },
  {
    "id": "test-fast-start",
    "question": "It's a flat day-one pitch and a draw does your side no good. Which Test opener would you pick to force the pace?",
    "choices": [
      {
        "name": "Matthew Hayden",
        "country_role": "AUS · Test opener"
      },
      {
        "name": "Virender Sehwag",
        "country_role": "IND · Test opener"
      }
    ]
  },
  {
    "id": "test-off-spin-variation",
    "question": "Two left-handers are set on a dry Test pitch. Which off-spinner would you bring on to break the stand?",
    "choices": [
      {
        "name": "Saqlain Mushtaq",
        "country_role": "PAK · Off-spin"
      },
      {
        "name": "Ravichandran Ashwin",
        "country_role": "IND · Off-spin"
      }
    ]
  },
  {
    "id": "odi-left-hand-finishers",
    "question": "Your side needs 55 from 48 balls in an ODI with three wickets left. Which left-hander would you want still in?",
    "choices": [
      {
        "name": "Michael Bevan",
        "country_role": "AUS · Middle-order batter"
      },
      {
        "name": "Michael Hussey",
        "country_role": "AUS · Middle-order batter"
      }
    ]
  },
  {
    "id": "t20-batting-at-the-death",
    "question": "You're setting a T20 target with six overs left and wickets in hand. Which batter do you send out now?",
    "choices": [
      {
        "name": "Jos Buttler",
        "country_role": "ENG · Wicketkeeper-batter"
      },
      {
        "name": "AB de Villiers",
        "country_role": "SA · Wicketkeeper-batter"
      }
    ]
  },
  {
    "id": "test-first-change",
    "question": "The new-ball pair have gone wicketless on a bouncy Test pitch. Which quick comes on first change?",
    "choices": [
      {
        "name": "Pat Cummins",
        "country_role": "AUS · Right-arm pace"
      },
      {
        "name": "Kagiso Rabada",
        "country_role": "SA · Right-arm pace"
      }
    ]
  },
  {
    "id": "wodi-seam-allrounders",
    "question": "In a women's ODI, you want a batter at five who can also bowl a full spell of seam if needed. Who gets the spot?",
    "choices": [
      {
        "name": "Ellyse Perry",
        "country_role": "AUS · Seam all-rounder"
      },
      {
        "name": "Nat Sciver-Brunt",
        "country_role": "ENG · Seam all-rounder"
      }
    ]
  },
  {
    "id": "test-number-three",
    "question": "Your opener goes in the second over of an overseas Test. Who would you want walking in at No. 3?",
    "choices": [
      {
        "name": "Rahul Dravid",
        "country_role": "IND · Top-order batter"
      },
      {
        "name": "Cheteshwar Pujara",
        "country_role": "IND · Top-order batter"
      }
    ]
  },
  {
    "id": "test-pace-control",
    "question": "You're defending 170 in the fourth innings without much help from the pitch. Which seamer would you trust to give nothing away?",
    "choices": [
      {
        "name": "Curtly Ambrose",
        "country_role": "WI · Right-arm pace"
      },
      {
        "name": "Shaun Pollock",
        "country_role": "SA · Right-arm pace"
      }
    ]
  },
  {
    "id": "t20-wrist-spin",
    "question": "Two power hitters have settled in after the T20 powerplay. Which leg-spinner do you bring on to break the partnership?",
    "choices": [
      {
        "name": "Rashid Khan",
        "country_role": "AFG · Leg-spin"
      },
      {
        "name": "Wanindu Hasaranga",
        "country_role": "SL · Leg-spin"
      }
    ]
  },
  {
    "id": "test-keeper-batter",
    "question": "Your Test keeper also has to bat at No. 6. Who would you pick for a tour with plenty of spin?",
    "choices": [
      {
        "name": "Kumar Sangakkara",
        "country_role": "SL · Wicketkeeper-batter"
      },
      {
        "name": "Andy Flower",
        "country_role": "ZIM · Wicketkeeper-batter"
      }
    ]
  },
  {
    "id": "odi-left-hand-middle-order",
    "question": "In an ODI, two spinners have slowed the scoring and you need a left-hander to change the tempo. Who goes in next?",
    "choices": [
      {
        "name": "Yuvraj Singh",
        "country_role": "IND · Middle-order batter"
      },
      {
        "name": "Suresh Raina",
        "country_role": "IND · Middle-order batter"
      }
    ]
  },
  {
    "id": "test-fast-bowling-short-burst",
    "question": "A Test partnership is pushing the game away on a flat pitch. Which quick gets five overs to shake things up?",
    "choices": [
      {
        "name": "Malcolm Marshall",
        "country_role": "WI · Right-arm pace"
      },
      {
        "name": "Dennis Lillee",
        "country_role": "AUS · Right-arm pace"
      }
    ]
  },
  {
    "id": "wodi-new-ball",
    "question": "The pitch is green for a women's ODI and you have first use of it. Who opens the bowling?",
    "choices": [
      {
        "name": "Jhulan Goswami",
        "country_role": "IND · Right-arm pace"
      },
      {
        "name": "Katherine Sciver-Brunt",
        "country_role": "ENG · Right-arm pace"
      }
    ]
  },
  {
    "id": "odi-pakistan-chase",
    "question": "Pakistan need 75 from the last 10 overs of an ODI, with four wickets left. Who would you want in the middle?",
    "choices": [
      {
        "name": "Javed Miandad",
        "country_role": "PAK · Middle-order batter"
      },
      {
        "name": "Inzamam-ul-Haq",
        "country_role": "PAK · Middle-order batter"
      }
    ]
  },
  {
    "id": "odi-first-change-quick",
    "question": "The opposition are ahead of the rate after 10 overs of an ODI. Which fast bowler would you bring on to disrupt the chase?",
    "choices": [
      {
        "name": "Darren Gough",
        "country_role": "ENG · Right-arm pace"
      },
      {
        "name": "Brett Lee",
        "country_role": "AUS · Right-arm pace"
      }
    ]
  },
  {
    "id": "odi-number-three-counterattack",
    "question": "You lose an opener in the first over of a World Cup final. Which No. 3 would you back to take the game to the bowlers?",
    "choices": [
      {
        "name": "Viv Richards",
        "country_role": "WI · Top-order batter"
      },
      {
        "name": "Ricky Ponting",
        "country_role": "AUS · Top-order batter"
      }
    ]
  },
  {
    "id": "test-left-hand-rearguard",
    "question": "You're five down at tea and need to bat out the final session of a Test for a draw. Which left-hander would you want at the crease?",
    "choices": [
      {
        "name": "Shivnarine Chanderpaul",
        "country_role": "WI · Middle-order batter"
      },
      {
        "name": "Allan Border",
        "country_role": "AUS · Middle-order batter"
      }
    ]
  },
  {
    "id": "odi-captaincy",
    "question": "The opposition need 45 from the last five overs of an ODI final. Who do you want setting the fields and choosing the bowlers?",
    "choices": [
      {
        "name": "MS Dhoni",
        "country_role": "IND · ODI captain"
      },
      {
        "name": "Eoin Morgan",
        "country_role": "ENG · ODI captain"
      }
    ]
  },
  {
    "id": "test-left-arm-spin",
    "question": "You need three wickets to win a Test on a wearing pitch. Which left-arm spinner takes over from one end?",
    "choices": [
      {
        "name": "Rangana Herath",
        "country_role": "SL · Left-arm orthodox"
      },
      {
        "name": "Bishan Singh Bedi",
        "country_role": "IND · Left-arm orthodox"
      }
    ]
  },
  {
    "id": "test-opening-defence",
    "question": "The pitch is seaming and your Test side needs someone to make the new ball old. Which opener would you pick?",
    "choices": [
      {
        "name": "Sunil Gavaskar",
        "country_role": "IND · Test opener"
      },
      {
        "name": "Geoffrey Boycott",
        "country_role": "ENG · Test opener"
      }
    ]
  },
  {
    "id": "ashes-seam-allrounders",
    "question": "An Ashes Test is deadlocked after three days. Which seam all-rounder would you back to swing it with bat or ball?",
    "choices": [
      {
        "name": "Ben Stokes",
        "country_role": "ENG · Seam all-rounder"
      },
      {
        "name": "Andrew Flintoff",
        "country_role": "ENG · Seam all-rounder"
      }
    ]
  },
  {
    "id": "t20-left-hand-openers",
    "question": "You have six overs of fielding restrictions and a short boundary on one side. Which left-handed T20 opener would you choose?",
    "choices": [
      {
        "name": "Chris Gayle",
        "country_role": "WI · T20 opener"
      },
      {
        "name": "David Warner",
        "country_role": "AUS · T20 opener"
      }
    ]
  },
  {
    "id": "wt20-chasing-openers",
    "question": "Your side is chasing 170 in a women's T20 final. Which left-handed opener would you back to set the pace?",
    "choices": [
      {
        "name": "Smriti Mandhana",
        "country_role": "IND · T20 opener"
      },
      {
        "name": "Beth Mooney",
        "country_role": "AUS · T20 opener"
      }
    ]
  },
  {
    "id": "test-left-arm-pace",
    "question": "Your Test attack already has three right-arm seamers. Which left-armer would you add for a quick pitch?",
    "choices": [
      {
        "name": "Zaheer Khan",
        "country_role": "IND · Left-arm pace"
      },
      {
        "name": "Mitchell Johnson",
        "country_role": "AUS · Left-arm pace"
      }
    ]
  },
  {
    "id": "test-keeping-to-pace",
    "question": "The new ball is flying through on a fast Test pitch. Which keeper would you back to hold a thin edge standing back?",
    "choices": [
      {
        "name": "Mark Boucher",
        "country_role": "SA · Wicketkeeper"
      },
      {
        "name": "Rod Marsh",
        "country_role": "AUS · Wicketkeeper"
      }
    ]
  },
  {
    "id": "t20-spin-allrounders",
    "question": "Your No. 8 has to bowl four overs of spin and might need to hit a late six. Who makes your T20 XI?",
    "choices": [
      {
        "name": "Shahid Afridi",
        "country_role": "PAK · Spin all-rounder"
      },
      {
        "name": "Sunil Narine",
        "country_role": "WI · Spin all-rounder"
      }
    ]
  },
  {
    "id": "odi-big-chase-openers",
    "question": "Your side has to chase 340 in an ODI on a good batting pitch. Who opens alongside your more cautious batter?",
    "choices": [
      {
        "name": "Martin Guptill",
        "country_role": "NZ · ODI opener"
      },
      {
        "name": "Fakhar Zaman",
        "country_role": "PAK · ODI opener"
      }
    ]
  },
  {
    "id": "test-attacking-leg-spin",
    "question": "A Test pitch is breaking up and the tail is exposed. Which leg-spinner would you bring on to finish the innings?",
    "choices": [
      {
        "name": "Anil Kumble",
        "country_role": "IND · Leg-spin"
      },
      {
        "name": "Mushtaq Ahmed",
        "country_role": "PAK · Leg-spin"
      }
    ]
  },
  {
    "id": "t20-seam-allrounders",
    "question": "You need a batter who can hit from ball one at No. 7 and bowl two overs of seam. Who makes your T20 XI?",
    "choices": [
      {
        "name": "Andre Russell",
        "country_role": "WI · Seam all-rounder"
      },
      {
        "name": "Hardik Pandya",
        "country_role": "IND · Seam all-rounder"
      }
    ]
  },
  {
    "id": "wt20-left-arm-spin",
    "question": "A pair of right-handers are threatening to run away with a women's T20 chase. Which left-arm spinner would you turn to?",
    "choices": [
      {
        "name": "Sophie Ecclestone",
        "country_role": "ENG · Left-arm orthodox"
      },
      {
        "name": "Jess Jonassen",
        "country_role": "AUS · Left-arm orthodox"
      }
    ]
  },
  {
    "id": "test-batting-against-spin",
    "question": "You're 60 for 3 on a turning first-day Test pitch. Which middle-order batter would you back to build a first-innings lead?",
    "choices": [
      {
        "name": "Mahela Jayawardene",
        "country_role": "SL · Middle-order batter"
      },
      {
        "name": "Mohammad Yousuf",
        "country_role": "PAK · Middle-order batter"
      }
    ]
  },
  {
    "id": "test-keeping-to-spin",
    "question": "There are footmarks outside off stump and your spinner is beating the bat. Who keeps wicket for the final session?",
    "choices": [
      {
        "name": "Jack Russell",
        "country_role": "ENG · Wicketkeeper"
      },
      {
        "name": "Ian Healy",
        "country_role": "AUS · Wicketkeeper"
      }
    ]
  },
  {
    "id": "odi-last-over-pace",
    "question": "An ODI final comes down to eight needed off six balls. Which quick gets the last over?",
    "choices": [
      {
        "name": "Jasprit Bumrah",
        "country_role": "IND · Right-arm pace"
      },
      {
        "name": "Jofra Archer",
        "country_role": "ENG · Right-arm pace"
      }
    ]
  },
  {
    "id": "test-batting-allrounders",
    "question": "You can pick one top-six batter who can share the bowling load across a five-Test series. Who makes your XI?",
    "choices": [
      {
        "name": "Jacques Kallis",
        "country_role": "SA · Batting all-rounder"
      },
      {
        "name": "Garfield Sobers",
        "country_role": "WI · Batting all-rounder"
      }
    ]
  }
];
