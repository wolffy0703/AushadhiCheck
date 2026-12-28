# AushadhiCheck Caregiver User Guide

> **Safety first:** AushadhiCheck is an informational household organizer, not a doctor or pharmacist. It cannot diagnose, prescribe, or approve a treatment plan. Do not use it to decide to start, stop, change, or catch up on a dose. Follow the prescriber's directions and confirm unclear details with a qualified health professional. Always check the physical medicine pack.

Use synthetic demo presets to learn the interface. For a real household plan, enter only details transcribed from the prescription and medicine packaging. The plan is stored in this browser; it is not sent to an AushadhiCheck server.

## 1. Open the app and try a demo

Open `public/index.html` in a browser, or serve the repository root locally with:

```sh
python -m http.server 8000
```

Visit [http://localhost:8000/public/](http://localhost:8000/public/) for service-worker caching in a secure local context. The app's core features do not require an internet connection.

At the top of the page, choose a one-click preset:

- **Elder Post-Fever Overlap Demo** loads synthetic Dolo 650 and Combiflam entries to demonstrate shared paracetamol detection and a sample schedule.
- **Multi-Phase Taper & Meal Schedule Demo** loads synthetic phased-course and meal-timing examples.

These are interface demonstrations, not sample prescriptions. Review or clear demo data before entering a household plan. Set the household wake, breakfast, lunch, dinner, and sleep times. The adult reference context is optional and only scopes the displayed reference check; it is not an age-based medical recommendation.

## 2. Enter and review the household plan

Use the medicine form to search a listed brand or enter a custom item. A brand lookup fills a reference composition where available, but the UI asks you to check the actual pack. For custom entries, transcribe ingredient names and strengths from the label; leave unknown details unresolved instead of guessing. Enter the dose, frequency, meal rule, minimum spacing, course dates or phases, and the current strip count only when those values are known from the prescribed instructions and pack.

Review the results on the page:

- Salt alerts identify duplicate listed active ingredients, reference-threshold prompts, or details the engine cannot verify.
- The timetable arranges entries around the configured routine and shows conflicts when the stated constraints do not fit.
- Course and stock cards show estimates only when the dates, phase, frequency, and stock inputs support a calculation. A depletion date is a logistics estimate, not an instruction to refill or change treatment.

Resolve uncertainties with the prescriber or pharmacist. Do not treat the absence of an alert as proof that a regimen is safe.

## 3. Print a chart or import calendar reminders

In the export section, select **Download A4 chart SVG** to save the printable chart, or **Print chart** to open the browser print flow. Check the print preview for landscape A4 sizing and keep the safety wording visible. The generated chart can become outdated when the plan or prescription changes; refresh it after updating entered information.

Select **Download .ics reminders** to save calendar events, then open or import the `.ics` file in a calendar app such as Google Calendar or Apple Calendar. Calendar import steps vary by app. These are reminders based on the entered schedule; they do not confirm that a dose was taken, and notifications may not fire while a device is offline.

Use **Export local JSON backup** to keep a separate copy of the browser plan. **Import JSON backup** replaces the current plan after confirmation. Anyone with access to the exported file can read its contents, so store it accordingly. **Delete local plan from this browser** removes the saved plan from this browser profile.

