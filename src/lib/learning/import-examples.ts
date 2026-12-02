/** Copyable examples for the current learning-guide import formats. */
export const markdownImportExample = "# Embedded Rust Foundations\n## Getting started\n### Microcontroller basics\n### Toolchain setup\n## Working with hardware\n### GPIO and digital signals\n#### Hands-on practice\n### Interrupts and timers\n## Review and next steps";

/** JSON v1 supports content blocks; Markdown import only preserves headings. */
export const jsonImportExample = JSON.stringify({
  "schemaVersion": 1,
  "title": "Embedded Rust Foundations",
  "description": "A practical curriculum showing the supported portable guide blocks and nested steps.",
  "nodes": [
    {
      "localKey": "foundations",
      "parentLocalKey": null,
      "title": "Foundations",
      "required": true,
      "completionMode": "structural",
      "blocks": [
        {
          "type": "text",
          "payload": {
            "body": "Start by understanding microcontrollers, memory, and peripherals. This is a reading block."
          }
        },
        {
          "type": "link",
          "payload": {
            "url": "https://docs.rust-embedded.org/book/",
            "label": "The Embedded Rust Book"
          }
        }
      ]
    },
    {
      "localKey": "toolchain",
      "parentLocalKey": "foundations",
      "title": "Set up your toolchain",
      "required": true,
      "completionMode": "manual",
      "blocks": [
        {
          "type": "text",
          "payload": {
            "body": "Install Rust and a suitable target before attempting the exercises."
          }
        },
        {
          "type": "checklist",
          "payload": {
            "items": [
              {
                "id": "install-rust",
                "label": "Install the Rust toolchain"
              },
              {
                "id": "read-docs",
                "label": "Read the target setup documentation"
              },
              {
                "id": "run-example",
                "label": "Run a small example"
              }
            ]
          }
        }
      ]
    },
    {
      "localKey": "gpio",
      "parentLocalKey": "foundations",
      "title": "GPIO basics",
      "required": true,
      "completionMode": "manual",
      "blocks": [
        {
          "type": "text",
          "payload": {
            "body": "Practice reading digital inputs and writing outputs. Treat this as a hands-on activity: describe what you tested and what changed."
          }
        },
        {
          "type": "code",
          "payload": {
            "language": "rust",
            "body": "fn main() {\n    let led_enabled = true;\n    assert!(led_enabled);\n}"
          }
        },
        {
          "type": "link",
          "payload": {
            "url": "https://docs.rust-embedded.org/discovery-mb2/",
            "label": "Embedded Rust Discovery"
          }
        }
      ]
    },
    {
      "localKey": "problems",
      "parentLocalKey": "gpio",
      "title": "Optional algorithm practice",
      "required": false,
      "completionMode": "manual",
      "blocks": [
        {
          "type": "problem",
          "payload": {
            "url": "https://codeforces.com/problemset/problem/4/A",
            "label": "Practice: Watermelon"
          }
        }
      ]
    },
    {
      "localKey": "review",
      "parentLocalKey": null,
      "title": "Review",
      "required": true,
      "completionMode": "manual",
      "blocks": [
        {
          "type": "text",
          "payload": {
            "body": "Explain GPIO and interrupts in your own words, then complete the checklist."
          }
        },
        {
          "type": "checklist",
          "payload": {
            "items": [
              {
                "id": "explain-gpio",
                "label": "Explain how GPIO works"
              },
              {
                "id": "explain-interrupts",
                "label": "Explain why interrupts are useful"
              }
            ]
          }
        }
      ]
    }
  ],
  "mediaManifest": []
}, null, 2);
