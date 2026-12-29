/**
 * MakerLens v2.0 — ESP32 WS2812B Smart Rack LED Beacon Firmware
 * PolyU Industrial Centre (IC) IE Maker Lab Solutions Challenge 2026/27 (Entry IEML-CHA-22)
 *
 * Hardware Target:
 *   - MCU: ESP32-WROOM-32 or ESP32-S3-DevKitC-1 (Wi-Fi 2.4 GHz)
 *   - Strip: WS2812B 5V Addressable RGB LED Strip (60 LEDs/m, 120 pixels across Racks R1-R4)
 *   - Level Shifter: 74AHCT125N (3.3V GPIO5 -> 5V DIN) + 330 Ohm series resistor + 1000uF cap
 *   - Power Budget: Hardware-capped at 5V / 1800 mA via FastLED power management for IC safety
 *
 * HTTP API:
 *   POST /beacon
 *   Body: { "zone": "B2", "drawer": "D3", "durationSec": 10 }
 *   Response 200: { "ok": true, "zone": "B2", "drawer": "D3", "ledStart": 16, "ledEnd": 23, "durationMs": 10000 }
 *
 *   GET /health  -> JSON telemetry (uptime, RSSI, active drawer count)
 *   POST /clear  -> Immediately extinguishes all active beacons
 */

#include <WiFi.h>
#include <WebServer.h>
#include <ESPmDNS.h>
#include <ArduinoJson.h>
#include <FastLED.h>
#include <math.h>

// ---------------------- Network & Hardware Config ----------------------
static const char* WIFI_SSID     = "PolyU-IC-MakerLab-IoT";
static const char* WIFI_PASSWORD = "CHANGE_ME_IC_VLAN_PSK";
static const char* MDNS_HOSTNAME = "makerlens-b2";

#define LED_PIN         5
#define NUM_LEDS        120
#define LED_TYPE        WS2812B
#define COLOR_ORDER     GRB
#define MAX_VOLTS       5
#define MAX_MILLIAMPS   1800
#define FRAME_INTERVAL  16   // ~62.5 FPS non-blocking refresh
#define MAX_SLOTS       8    // Concurrent multi-student drawer beacons

CRGB leds[NUM_LEDS];
WebServer server(80);

// ---------------------- Physical Zone/Drawer -> LED Pixel Map ----------------------
struct DrawerSegment {
  const char* zone;
  const char* drawer;
  const char* label;
  uint16_t startLed;
  uint16_t endLed;
};

static const DrawerSegment DRAWER_MAP[] = {
  { "B2", "D1",    "Zone B2 Rack R2 Drawer D1 (Deburring Knives)",         0,   7 },
  { "B2", "D2",    "Zone B2 Rack R4 Drawer D2 (M2/M2.5 Metric Fasteners)", 8,  15 },
  { "B2", "D3",    "Zone B2 Rack R4 Drawer D3 (M3 Hex Nuts & Bolts)",     16,  23 },
  { "B2", "D4",    "Zone B2 Rack R4 Drawer D4 (M4/M5 Socket Cap Bolts)",  24,  31 },
  { "B2", "S2",    "Zone B2 Shadow-Board S2 (Mitutoyo Digital Calipers)", 32,  43 },
  { "A1", "T2",    "Zone A1 Dry-Box Tray T2 (0.4mm Hardened Nozzles)",    44,  51 },
  { "C1", "L1",    "Zone C1 Laser Side Tray L1 (Focus Gauge & Pins)",     52,  59 },
  { "D1", "R2-D1", "Zone D1 Bench 04 Drawer R2-D1 (Lead-Free Solder)",    60,  67 },
  { "E1", "A12",   "Zone E1 Scrap Supermarket Slot SCRAP-A12",            68,  79 },
  { "E1", "A01",   "Zone E1 Scrap Supermarket Slots SCRAP-A01..A14",      80,  95 }
};
static const size_t DRAWER_MAP_LEN = sizeof(DRAWER_MAP) / sizeof(DRAWER_MAP[0]);

// ---------------------- Non-Blocking millis() Beacon State ----------------------
struct ActiveBeacon {
  bool active;
  uint16_t startLed;
  uint16_t endLed;
  uint32_t startMs;
  uint32_t durationMs;
  CRGB color;
  const char* zone;
  const char* drawer;
};

static ActiveBeacon activeBeacons[MAX_SLOTS];
static uint32_t lastFrameMs = 0;

static void sendCorsHeaders() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
}

static const DrawerSegment* findSegment(const char* zone, const char* drawer) {
  for (size_t i = 0; i < DRAWER_MAP_LEN; ++i) {
    if (strcasecmp(DRAWER_MAP[i].zone, zone) == 0 &&
        strcasecmp(DRAWER_MAP[i].drawer, drawer) == 0) {
      return &DRAWER_MAP[i];
    }
  }
  return nullptr;
}

static void triggerSegment(const DrawerSegment* seg, uint32_t durationMs) {
  const uint32_t now = millis();
  // Reuse existing slot if the same drawer is re-triggered
  for (size_t i = 0; i < MAX_SLOTS; ++i) {
    if (activeBeacons[i].active &&
        activeBeacons[i].startLed == seg->startLed &&
        activeBeacons[i].endLed == seg->endLed) {
      activeBeacons[i].startMs = now;
      activeBeacons[i].durationMs = durationMs;
      return;
    }
  }
  // Allocate free slot (or overwrite oldest slot)
  size_t targetIdx = 0;
  uint32_t oldestStart = UINT32_MAX;
  for (size_t i = 0; i < MAX_SLOTS; ++i) {
    if (!activeBeacons[i].active) {
      targetIdx = i;
      break;
    }
    if (activeBeacons[i].startMs < oldestStart) {
      oldestStart = activeBeacons[i].startMs;
      targetIdx = i;
    }
  }

  CRGB pulseColor = (strcasecmp(seg->zone, "E1") == 0)
                      ? CRGB(16, 185, 129)   // Emerald green for Circular Scrap Rack
                      : CRGB(6, 214, 242);   // MakerLens High-Visibility Cyan

  activeBeacons[targetIdx] = {
    true,
    seg->startLed,
    seg->endLed,
    now,
    durationMs,
    pulseColor,
    seg->zone,
    seg->drawer
  };
}

// Non-blocking 60 FPS sinusoidal pulse animator using millis()
static void updateLedBeacons() {
  const uint32_t now = millis();
  if (now - lastFrameMs < FRAME_INTERVAL) {
    return;
  }
  lastFrameMs = now;

  fill_solid(leds, NUM_LEDS, CRGB::Black);
  bool anyLit = false;

  for (size_t i = 0; i < MAX_SLOTS; ++i) {
    if (!activeBeacons[i].active) continue;

    const uint32_t elapsed = now - activeBeacons[i].startMs;
    if (elapsed >= activeBeacons[i].durationMs) {
      activeBeacons[i].active = false;
      continue;
    }

    anyLit = true;
    // 1.25 Hz sinusoidal breathing wave (min brightness 95/255, peak 255/255)
    const float phase = (float)(elapsed % 800) / 800.0f;
    const float wave = 0.5f + 0.5f * sinf(phase * 6.2831853f);
    const uint8_t scale = (uint8_t)(95.0f + 160.0f * wave);

    for (uint16_t px = activeBeacons[i].startLed; px <= activeBeacons[i].endLed && px < NUM_LEDS; ++px) {
      CRGB c = activeBeacons[i].color;
      c.nscale8_video(scale);
      leds[px] = c;
    }
  }

  FastLED.show();
  (void)anyLit;
}

// ---------------------- HTTP Route Handlers ----------------------
static void handleOptions() {
  sendCorsHeaders();
  server.send(204);
}

static void handlePostBeacon() {
  sendCorsHeaders();
  if (!server.hasArg("plain")) {
    server.send(400, "application/json", "{\"ok\":false,\"error\":\"Missing JSON body\"}");
    return;
  }

  StaticJsonDocument<256> reqDoc;
  DeserializationError err = deserializeJson(reqDoc, server.arg("plain"));
  if (err) {
    server.send(400, "application/json", "{\"ok\":false,\"error\":\"Invalid JSON syntax\"}");
    return;
  }

  const char* zone = reqDoc["zone"] | "B2";
  const char* drawer = reqDoc["drawer"] | "D3";
  uint32_t durationSec = reqDoc["durationSec"] | 10;
  if (durationSec < 1) durationSec = 1;
  if (durationSec > 60) durationSec = 60;

  const DrawerSegment* seg = findSegment(zone, drawer);
  if (!seg) {
    server.send(404, "application/json", "{\"ok\":false,\"error\":\"Unknown zone/drawer mapping\"}");
    return;
  }

  const uint32_t durationMs = durationSec * 1000UL;
  triggerSegment(seg, durationMs);

  StaticJsonDocument<320> resDoc;
  resDoc["ok"] = true;
  resDoc["device"] = MDNS_HOSTNAME;
  resDoc["zone"] = seg->zone;
  resDoc["drawer"] = seg->drawer;
  resDoc["label"] = seg->label;
  resDoc["ledStart"] = seg->startLed;
  resDoc["ledEnd"] = seg->endLed;
  resDoc["durationMs"] = durationMs;
  resDoc["timingMode"] = "non_blocking_millis";
  resDoc["powerCapMa"] = MAX_MILLIAMPS;

  String out;
  serializeJson(resDoc, out);
  server.send(200, "application/json", out);
}

static void handleClear() {
  sendCorsHeaders();
  for (size_t i = 0; i < MAX_SLOTS; ++i) {
    activeBeacons[i].active = false;
  }
  fill_solid(leds, NUM_LEDS, CRGB::Black);
  FastLED.show();
  server.send(200, "application/json", "{\"ok\":true,\"cleared\":true}");
}

static void handleHealth() {
  sendCorsHeaders();
  uint8_t activeCount = 0;
  for (size_t i = 0; i < MAX_SLOTS; ++i) {
    if (activeBeacons[i].active) activeCount++;
  }

  StaticJsonDocument<256> doc;
  doc["status"] = "online";
  doc["device"] = MDNS_HOSTNAME;
  doc["ip"] = WiFi.localIP().toString();
  doc["rssiDbm"] = WiFi.RSSI();
  doc["uptimeSec"] = millis() / 1000UL;
  doc["activeBeacons"] = activeCount;
  doc["mappedDrawers"] = (uint16_t)DRAWER_MAP_LEN;

  String out;
  serializeJson(doc, out);
  server.send(200, "application/json", out);
}

void setup() {
  Serial.begin(115200);
  FastLED.addLeds<LED_TYPE, LED_PIN, COLOR_ORDER>(leds, NUM_LEDS).setCorrection(TypicalLEDStrip);
  FastLED.setMaxPowerInVoltsAndMilliamps(MAX_VOLTS, MAX_MILLIAMPS);
  fill_solid(leds, NUM_LEDS, CRGB::Black);
  FastLED.show();

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.printf("[MakerLens] Connecting to %s", WIFI_SSID);
  uint32_t t0 = millis();
  while (WiFi.status() != WL_CONNECTED && (millis() - t0) < 15000UL) {
    delay(250);
    Serial.print(".");
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("[MakerLens] Online at http://%s (mDNS: http://%s.local)\n",
                  WiFi.localIP().toString().c_str(), MDNS_HOSTNAME);
    MDNS.begin(MDNS_HOSTNAME);
  }

  server.on("/beacon", HTTP_OPTIONS, handleOptions);
  server.on("/beacon", HTTP_POST, handlePostBeacon);
  server.on("/clear",  HTTP_OPTIONS, handleOptions);
  server.on("/clear",  HTTP_POST, handleClear);
  server.on("/health", HTTP_GET, handleHealth);
  server.begin();
}

void loop() {
  server.handleClient();
  updateLedBeacons();
}
