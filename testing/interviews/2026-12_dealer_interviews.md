# Dealer staff interviews (real, primary evidence)

- **Date:** 2 December 2026 (confirmed by the student). Written answers to a 7-question questionnaire in Thai; the English translation was added on 2026-12-11.
- **Participants:** D1 and D2, dealership staff at motorcycle dealerships in Thailand (role titles not recorded). Anonymous.
- **Participants:** 2 staff at Thai motorcycle dealerships, coded **D1** and **D2**. No names or contact details are stored here.
- **Translation:** the English below was translated by Claude (Claude Code, Opus 5.5) and must be checked by the student. The Thai original is kept word for word under each answer.
- **Still to confirm (student):** exact role titles, dealership type/brand, and that both participants agreed to be quoted anonymously.

**Method notes and limits**
- The questions were asked in writing; nothing was observed in person.
- Q6 is a leading question: it describes the AI system and asks whether it would be useful. Answers to Q6 show interest, not willingness to pay.
- Neither participant has used RideMatch AI.
- Two people is a small sample.

---

## D1

| # | Question (EN) | Answer (EN translation) | Original (TH) |
|---|---|---|---|
| 1 | Which channels do customers currently use to ask about motorcycles? | Email, LINE | Email Line |
| 2 | What problems or obstacles do sales staff face in recommending bikes and following up with customers? | Matching targets with customer groups takes a long time. | Targetกับกลุ่มลูกค้าใช้เวลากว่าจะmatch |
| 3 | When organising events such as an XMAX or PG-1 trip, how do you find information and choose which customers to invite? | Send email or LINE. | ส่งemail หรือLine |
| 4 | Where do you keep data on customers who bought bikes, service-centre history and event-participation history? | The data is kept only in separate files, scattered around. | ข้อมูลเก็บแต่ไฟล์แยกกระจายกัน |
| 5 | Which part of the work takes the most time, or where would you like a system to help? | Customer data when we need to contact customers, for example for an event. | ข้อมูลลูกค้าเวลาต้องการติดต่อ เช่นทำevent |
| 6 | If an AI system helped recommend bikes, select customers for events and draft messages to customers, would it be useful? Why? | Useful. | มีประโยชน์ |
| 7 | What concerns do you have about using AI in your work? | Privacy, but no concerns about anything else. | Privacy แต่ส่วนอื่นไม่กังวล |

## D2

| # | Question (EN) | Answer (EN translation) | Original (TH) |
|---|---|---|---|
| 1 | Which channels do customers currently use to ask about motorcycles? | Calling the shop's phone number, LINE, the Facebook page. | โทรเบอร์ร้าน ไลน์ เพจ |
| 2 | What problems or obstacles do sales staff face in recommending bikes and following up with customers? | Customers who message the page to ask questions go silent once they have the information. | ลูกค้าที่ทักมาสอบถามทางเพจพอได้ข้อมูลไปแล้วจะเงียบหาย |
| 3 | When organising events such as an XMAX or PG-1 trip, how do you find information and choose which customers to invite? | We look at the data of customers who actually bought bikes from us and phone them to ask. If not enough of our customers join to reach the number we set, we invite customers in the club group on Facebook. | เราดูข้อมูลลูกค้าที่ซื้อรถเราจริงๆโทรสอบถาม ลูกค้าเรา ไปไม่ครบตามจำนวนที่เราตั้งไว้ก็จะเชิญชวนลูกค้าในกลุ่มคลับใน Facebook |
| 4 | Where do you keep data on customers who bought bikes, service-centre history and event-participation history? | Data on customers who bought bikes is in the shop's old system. Data on customers who used the service centre is in Yamaha's system, but searching it is quite hard: you can't see how many times this person has come in. | ข้อมูลลูกค้าที่มาซื้อรถ อยู่ในระบบเก่าร้าน ข้อมูลลูกค้าที่เคยเข้าศูนย์บริการจะอยู่ในระบบของยามาฮ่า แต่การค้นหามันค่อนข้างยากมันดูไม่ได้ว่าคนนี้ทำไปกี่ครั้ง |
| 5 | Which part of the work takes the most time, or where would you like a system to help? | Back-office data, covering both parts sales and service. | ข้อมูลระบบหลังบ้านทั้งการขายอะไหล่บริการ |
| 6 | If an AI system helped recommend bikes, select customers for events and draft messages to customers, would it be useful? Why? | Very useful, because the shop doesn't yet have AI helping in a serious way. | คิดว่ามีประโยชน์มาก เพราะที่ร้านยังไม่ได้มีระบบ ai เข้ามาช่วยแบบจริงจัง |
| 7 | What concerns do you have about using AI in your work? | Personally not much concern. If anything, it would be stability (reliability). | ส่วนตัวไม่ได้มีกังวลอะไรมากนัก ถ้าจะให้กังวลก็คงเรื่องความเสถียร |

---

## What this evidence supports (analysis, Claude draft for student review)

| Observation | Source | Effect on RideMatch |
|---|---|---|
| Customer data is split across files or systems and is hard to search | D1 Q4, D2 Q4 | Confirms the problem. Import and validation of a combined owner list matter as much as the AI step |
| Choosing whom to invite is slow and manual (matching takes time; phoning past buyers one by one) | D1 Q2, D2 Q3 | Confirms the core use case: audience selection for events |
| LINE is used by both, plus email (D1) and phone and Facebook page (D2) | D1 Q1/Q3, D2 Q1 | Supports LINE, email and Facebook drafts. Phone is not covered |
| When seats aren't filled, D2 falls back to the Facebook club group | D2 Q3 | Supports the Facebook post draft and tracked sign-up links |
| Concerns: privacy (D1), stability (D2) | D1 Q7, D2 Q7 | Matches the existing controls: structured names, contacts and IDs are excluded from the AI payload and contact details in notes are masked (names or addresses typed in notes may not be detected); rules-only mode keeps working without AI |

**Contrary or new evidence**
- D2's biggest time cost (Q5) is back-office parts and service data, which RideMatch does not address.
- D2's follow-up problem is leads from the Facebook page going silent (Q2), which is also outside the current scope.
- D2 cannot see service visit counts in the manufacturer's system, so RideMatch's service-history field depends on data the dealer may not be able to export.

**Not supported by this evidence:** time saved, willingness to pay THB 1,490, or that staff would trust AI-selected audiences.
