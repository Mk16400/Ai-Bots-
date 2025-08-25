# 🤖 BOT ASSIGNMENT WORKFLOW - VISUAL DIAGRAM

## 🔄 COMPLETE WORKFLOW FLOWCHART

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           BOT ASSIGNMENT WORKFLOW                           │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   PHASE 1:      │    │   PHASE 2:      │    │   PHASE 3:      │
│  BOT CREATION   │    │  BOT ASSIGNMENT │    │ AGENT LOGIN     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│ 1. Admin creates│    │ 1. Admin assigns│    │ 1. System auto- │
│    bot via UI   │    │    bot to agent │    │    logs agent   │
│                 │    │                 │    │    into Vicidial│
│ 2. Bot stored in│    │ 2. Assignment   │    │                 │
│    Firebase     │    │    record created│    │ 2. Agent session│
│                 │    │                 │    │    established  │
│ 3. Bot status:  │    │ 3. Bot updated  │    │                 │
│    inactive     │    │    with agent   │    │ 3. Bot starts   │
│                 │    │                 │    │    monitoring   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         └───────────────────────┼───────────────────────┘
                                 │
                                 ▼
                    ┌─────────────────────────┐
                    │   PHASE 4: CALL HANDLING│
                    └─────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CALL PROCESSING                                │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐
│   STEP 1:   │  │   STEP 2:   │  │   STEP 3:   │  │   STEP 4:   │  │   STEP 5:   │
│ CALL DETECT │  │ BOT INTERCEPT│  │ AUDIO GEN   │  │ AUDIO PLAY  │  │ CONVERSATION│
└─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘
        │               │               │               │               │
        ▼               ▼               ▼               ▼               ▼
┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐
│AMI detects  │  │Bot identifies│  │TTS generates│  │AudioBridge  │  │Bot processes│
│incoming call│  │call belongs  │  │speech from  │  │plays audio  │  │user input & │
│             │  │to assigned   │  │bot script   │  │to customer  │  │responds     │
│             │  │agent         │  │             │  │             │  │             │
└─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘
        │               │               │               │               │
        └───────────────┼───────────────┼───────────────┼───────────────┘
                        │               │               │
                        ▼               ▼               ▼
                    ┌─────────────────────────────────────────┐
                    │           CALL COMPLETION               │
                    └─────────────────────────────────────────┘
                                │
                                ▼
                    ┌─────────────────────────┐
                    │ 1. Call logged to DB    │
                    │ 2. Statistics updated   │
                    │ 3. Agent made ready     │
                    │ 4. Next call processed  │
                    └─────────────────────────┘
```

## 🗄️ DATABASE INTERACTIONS

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           DATABASE OPERATIONS                               │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   BOTS      │    │BOT_ASSIGNMENTS│   │  CALL_LOGS  │    │   AGENTS    │
│ Collection  │    │ Collection   │   │ Collection  │    │ Collection  │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
        │                   │                   │                   │
        ▼                   ▼                   ▼                   ▼
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│• Bot created│    │• Assignment │    │• Call start │    │• Agent info │
│• Script     │    │  created    │    │• Audio logs │    │• Status     │
│• Voice      │    │• Agent link │    │• Conversation│   │• Session    │
│• Intents    │    │• Campaign   │    │• Disposition│   │• Settings   │
│• Settings   │    │• Statistics │    │• Duration   │   │             │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
        │                   │                   │                   │
        └───────────────────┼───────────────────┼───────────────────┘
                            │                   │
                            ▼                   ▼
                    ┌─────────────────────────────────┐
                    │      IN-MEMORY TRACKING         │
                    └─────────────────────────────────┘
                                    │
                                    ▼
                    ┌─────────────────────────────────┐
                    │• activeAssignments Map          │
                    │• agentSessions Map              │
                    │• callSessions Map               │
                    │• conversationStates Map         │
                    │• activeBots Map                 │
                    └─────────────────────────────────┘
```

## 🔧 TECHNICAL INTEGRATION POINTS

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        TECHNICAL COMPONENTS                                │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  FRONTEND   │    │   BACKEND   │    │  VICIDIAL   │    │  ASTERISK   │
│   (React)   │    │  (Node.js)  │    │   (Web)     │    │   (AMI)     │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
        │                   │                   │                   │
        ▼                   ▼                   ▼                   ▼
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│• Bot Mgmt UI│    │• Express API│    │• Puppeteer  │    │• AMI Client │
│• Assignment │    │• Socket.io  │    │• Web Scraping│   │• Call Events│
│• Monitoring │    │• Services   │    │• Session Mgmt│   │• Audio Play │
│• Real-time  │    │• Firebase   │    │• Agent Login│   │• Channel Ctrl│
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
        │                   │                   │                   │
        └───────────────────┼───────────────────┼───────────────────┘
                            │                   │
                            ▼                   ▼
                    ┌─────────────────────────────────┐
                    │      EXTERNAL SERVICES          │
                    └─────────────────────────────────┘
                                    │
                                    ▼
                    ┌─────────────────────────────────┐
                    │• Google Cloud TTS              │
                    │• Google Cloud STT              │
                    │• Firebase Firestore            │
                    │• AudioBridgeService            │
                    └─────────────────────────────────┘
```

## 📊 REAL-TIME DATA FLOW

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           REAL-TIME DATA FLOW                               │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   CLIENT    │    │   SERVER    │    │  VICIDIAL   │    │  CUSTOMER   │
│  (Browser)  │    │ (Node.js)   │    │   (Phone)   │    │   (Phone)   │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
        │                   │                   │                   │
        ▼                   ▼                   ▼                   ▼
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│1. Assign Bot│    │2. Create    │    │3. Agent     │    │4. Call      │
│   to Agent  │    │   Assignment│    │   Login     │    │   Rings     │
│             │    │             │    │             │    │             │
│5. Monitor   │    │6. Track     │    │7. Ready     │    │8. Answers   │
│   Status    │    │   Calls     │    │   Status    │    │   Call      │
│             │    │             │    │             │    │             │
│9. Real-time │    │10. Process  │    │11. Call     │    │12. Hears    │
│   Updates   │    │    Audio    │    │   Control   │    │   Bot       │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
        │                   │                   │                   │
        └───────────────────┼───────────────────┼───────────────────┘
                            │                   │
                            ▼                   ▼
                    ┌─────────────────────────────────┐
                    │      AUDIO PROCESSING           │
                    └─────────────────────────────────┘
                                    │
                                    ▼
                    ┌─────────────────────────────────┐
                    │1. TTS: Text → Speech            │
                    │2. AudioBridge: Speech → Call    │
                    │3. STT: Speech → Text            │
                    │4. Intent: Text → Action         │
                    │5. Response: Action → Speech     │
                    └─────────────────────────────────┘
```

## 🎯 KEY SUCCESS METRICS

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           SUCCESS METRICS                                  │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  ASSIGNMENT │    │   CALL      │    │   AUDIO     │    │  CONVERSATION│
│   SUCCESS   │    │  INTERCEPT  │    │   PLAYBACK  │    │   QUALITY   │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
        │                   │                   │                   │
        ▼                   ▼                   ▼                   ▼
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│• Bot created│    │• AMI events │    │• TTS working│    │• Intent     │
│• Agent found│    │• Call detect│    │• Audio file │    │  recognition│
│• Assignment │    │• Bot match  │    │• Channel    │    │• Response   │
│  created    │    │• Intercept  │    │  found      │    │  generation │
│• Agent login│    │• Call route │    │• Audio play │    │• Conversation│
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
        │                   │                   │                   │
        └───────────────────┼───────────────────┼───────────────────┘
                            │                   │
                            ▼                   ▼
                    ┌─────────────────────────────────┐
                    │      MONITORING & LOGGING       │
                    └─────────────────────────────────┘
                                    │
                                    ▼
                    ┌─────────────────────────────────┐
                    │• Assignment statistics          │
                    │• Call completion rates          │
                    │• Audio playback success         │
                    │• Conversation quality metrics   │
                    │• Error tracking & alerts        │
                    └─────────────────────────────────┘
```

This visual diagram shows the complete end-to-end workflow of how a bot gets assigned to an agent and handles calls, including all the technical components, database interactions, and real-time data flow. 