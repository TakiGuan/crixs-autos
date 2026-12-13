---
title: A check worth keeping
summary: A small Python test for the difference between zero and a missing reading.
date: 2026-12-06
lang: en
category: Engineering
tags: [Python, Data]
draft: false
---

Zero is a reading. A missing value is not. A truthiness check treats both alike.

```python
def display_count(value):
    return '—' if value is None else str(value)

assert display_count(0) == '0'
assert display_count(None) == '—'
```

A dash on a dashboard is an invitation to ask a question. A zero looks like an answer.
