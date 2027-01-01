import type { PresetType } from '../src/types';

export type Section = [heading: string, body: string];
export interface Page {
  path: string;
  name: string;
  title: string;
  description: string;
  intro: string;
  sections: Section[];
  preset?: PresetType;
  account?: 'saved' | 'history';
}

export const tools: Page[] = [
  {
    path: '/', name: 'Free QR Code Generator', preset: 'url',
    title: 'Free QR Code Generator – Custom QR Codes | QR_it',
    description: 'Create free QR codes for websites, Wi-Fi, text, email and phone numbers. Customize colors and logos, then download PNG or SVG.',
    intro: 'Add your content, choose a style and download a PNG or SVG. No account required.',
    sections: [
      ['What can I make?', 'Link a café menu to a printed table card, share a guest network at a rental or put a contact card on a conference badge. Choose a tool below to start with the right fields.'],
      ['Will my code expire?', 'A static code contains the data you enter. QR it does not need to stay online for the code to scan. A linked page can still move or disappear.'],
      ['Can I change the destination?', 'Changing the content means creating a new code. If you control a stable web address, you can update the page at that address without reprinting.'],
      ['What does signing in do?', 'Signing in lets you save designs and view your account history. Quick downloads work without saving. Refreshing clears unsaved edits.'],
    ],
  },
  {
    path: '/wifi-qr-code-generator', name: 'Wi-Fi QR Code Generator', preset: 'wifi',
    title: 'Free Wi-Fi QR Code Generator for Guest Networks | QR_it',
    description: 'Make a Wi-Fi QR code with a network name, security type and password. Download a printable PNG or SVG for guests.',
    intro: 'Enter your network details. Anyone who can see the code may be able to read the password.',
    sections: [
      ['Set up a guest card', 'Use a dedicated guest network. Copy its name exactly, select the security setting from your router and tick Hidden network only if the name is hidden. For an open network choose None.'],
      ['Who can read the password?', 'The image itself contains the network details. Keep it where only invited guests can see it. A quick download avoids account storage. Saving requires confirmation and stores the details and images.'],
      ['After a password change', 'Make a new code and replace every old copy. Test with a phone that has not already joined the network.'],
    ],
  },
  {
    path: '/url-qr-code-generator', name: 'URL QR Code Generator', preset: 'url',
    title: 'Turn a Website Link into a QR Code | QR_it',
    description: 'Convert a website link into a custom QR code for menus, signs and handouts. Export PNG or SVG without signing in.',
    intro: 'Paste the address visitors should open. Replace the example before downloading.',
    sections: [
      ['Choose a link that will last', 'For a restaurant menu, use a page on a domain you control. Keep that address when you change dishes or prices. Avoid temporary links and links containing private access tokens.'],
      ['Check the destination', 'Scan a proof and open the link while signed out. Confirm that it loads the expected page on mobile without requiring your own login.'],
    ],
  },
  {
    path: '/text-qr-code-generator', name: 'Text QR Code Generator', preset: 'text',
    title: 'Create a Plain Text QR Code for Offline Reading | QR_it',
    description: 'Encode a note, reference number or short instructions as plain text. Download the QR code as a PNG or vector SVG.',
    intro: 'Write a short note that a reader can display without opening a website.',
    sections: [
      ['Try an equipment label', 'Include the equipment ID, the room and a short instruction. The text travels in the image, so anyone holding a copy can read it.'],
      ['Keep the pattern simple', 'Long messages and some characters require more space. If the preview is too dense, shorten the note or link to a page with the full instructions.'],
    ],
  },
  {
    path: '/email-qr-code-generator', name: 'Email QR Code Generator', preset: 'email',
    title: 'Create a QR Code for an Email Draft | QR_it',
    description: 'Set a recipient, subject and optional message for an email QR code. Export a PNG or SVG for feedback cards and event signs.',
    intro: 'Prepare an email draft. The person scanning reviews and sends it in their mail app.',
    sections: [
      ['Collect feedback', 'Use a shared inbox and a subject such as Workshop feedback. Leave space in the message for the visitor’s own comments.'],
      ['What happens on scan?', 'The code contains a mailto link. A compatible app can open a draft. Test the subject and body in your intended email apps before printing.'],
    ],
  },
  {
    path: '/phone-qr-code-generator', name: 'Phone QR Code Generator', preset: 'phone',
    title: 'Make a Click-to-Call Phone Number QR Code | QR_it',
    description: 'Turn a phone number into a QR code for a call prompt. Create and download a phone QR in PNG or SVG.',
    intro: 'Enter a public phone number with its country code for a call prompt on compatible devices.',
    sections: [
      ['Put a number on a sign', 'Use the main reception line on an entrance sign. Print the number in text beside the code so people can also dial manually.'],
      ['Check the dialer', 'Scan the code and compare every digit in the phone app. Leave extensions out of the number and print them separately.'],
    ],
  },
  {
    path: '/vcard-qr-code-generator', name: 'vCard QR Code Generator', preset: 'vcard',
    title: 'Share Contact Details with a vCard QR Code | QR_it',
    description: 'Make a vCard QR for a business card or badge. Include a name and optional organization, phone number and email address.',
    intro: 'Enter the contact details you want to share. A compatible scanner can offer to add them to an address book.',
    sections: [
      ['Make a business card', 'Start with a full name. Add a business line, work email and organization. Use only the details you want everyone with a copy to read.'],
      ['Test the contact', 'Scan your proof, review the contact fields and save a test entry. The contact data is in the image, so changing a number means replacing the printed code.'],
    ],
  },
  {
    path: '/sms-qr-code-generator', name: 'SMS QR Code Generator', preset: 'sms',
    title: 'Create a QR Code for a Text Message | QR_it',
    description: 'Prepare an SMS draft with an international phone number and optional message, then download the QR code for a sign or event.',
    intro: 'Choose a recipient and an optional message. The person scanning decides whether to send it.',
    sections: [
      ['Make an event sign', 'Use a public event number with the country prefix. Try a short starter message such as “Please send the schedule” and leave room for a question.'],
      ['Check the message app', 'Some devices handle prefilled text differently. Test the recipient and message body on your intended devices and include a printed number as a fallback.'],
    ],
  },
  {
    path: '/whatsapp-qr-code-generator', name: 'WhatsApp QR Code Generator', preset: 'whatsapp',
    title: 'Create a WhatsApp Chat QR Code | QR_it',
    description: 'Create a QR code for a WhatsApp chat with an international number and optional starter message. Download PNG or SVG.',
    intro: 'Build a link for a WhatsApp conversation. Use a public number that is already on WhatsApp.',
    sections: [
      ['Start a conversation', 'Enter the full number including the country prefix, then add an optional question such as “Is this item available?” The QR code contains a wa.me link.'],
      ['Check the recipient', 'Open a test scan and verify the contact before printing. QR it does not verify the number, access your messages or send a message on your behalf.'],
    ],
  },
  {
    path: '/qr-code-with-logo', name: 'QR Code Generator with Logo', preset: 'url',
    title: 'Add a Custom Logo to a QR Code | QR_it',
    description: 'Upload a logo, adjust its size and preview a branded QR with high error correction. Download a PNG or SVG.',
    intro: 'Replace the example link, then add a logo in step 2. High error correction turns on automatically.',
    sections: [
      ['Choose a simple mark', 'Use a square symbol with the important detail in the center. The editor crops the logo to a static square image. Its outline stays visible against a light badge.'],
      ['If the code is hard to scan', 'Reduce the logo size and switch to dark square modules. Test a copy at the final size and remove the logo if needed. High correction cannot guarantee a successful scan.'],
    ],
  },
  {
    path: '/qr-code-generator-svg', name: 'SVG QR Code Generator', preset: 'url',
    title: 'Download a Vector SVG QR Code for Print | QR_it',
    description: 'Create a scalable SVG QR code for print layouts. Learn what stays vector and how to preserve the clear border around the code.',
    intro: 'Choose Quick SVG to download scalable QR shapes for a print layout.',
    sections: [
      ['What stays vector?', 'The QR modules remain vector shapes. An optional center logo is an embedded PNG crop. Check its sharpness at the size you plan to print.'],
      ['Place the file in a layout', 'Import the SVG, lock its proportions and keep the full outer margin. If your design tool does not accept SVG, use Quick PNG and check a proof.'],
    ],
  },
];

export const guides: Page[] = [
  {
    path: '/guides/static-vs-dynamic-qr-codes', name: 'Static vs. dynamic QR codes',
    title: 'Static vs. Dynamic QR Codes – What Can You Change? | QR_it',
    description: 'Compare a fixed QR payload with a managed redirect and decide what to print when a destination may change.',
    intro: 'The difference is where the destination lives. QR it creates static QR codes.',
    sections: [
      ['What the camera reads', 'A QR it image contains the exact text, contact details or link you encode. Scanning that image does not pass through a QR it redirect. Deleting the saved design does not disable printed copies.'],
      ['When a page changes', 'Suppose you print a code for a lunch menu. If it points to the same menu page all year, you can replace the page contents each morning. If you change the address itself, the printed code still points to the original address.'],
      ['How a managed redirect differs', 'A dynamic service typically encodes a redirect link and lets you change its target. That adds a dependency on the service and can make scan tracking possible. QR it does not offer redirects or scan analytics.'],
      ['Before a long print run', 'Choose an address you expect to maintain, test it from outside your account and keep a record of the printed destination. For details that must work offline, use a short text code.'],
    ],
  },
  {
    path: '/guides/qr-code-print-size', name: 'How to size and test a printed QR code',
    title: 'QR Code Print Size and Scan Testing Guide | QR_it',
    description: 'Plan the size of a QR code for a card or sign, preserve its margin and scan a test print under realistic lighting.',
    intro: 'A business card and a window sign are read from different distances. Test the actual printed design before choosing a size.',
    sections: [
      ['Start with the viewing distance', 'Mark where someone will stand. Print a few versions at different widths on the intended material, using actual size in the print dialog. Try them from that spot with more than one phone.'],
      ['Protect the clear border', 'QR it leaves four modules of clear space around the pattern. A module is one small square in the grid. Keep that border intact, away from nearby type, trim lines and folds.'],
      ['Check density and contrast', 'More data can put more squares into the same space. Enlarge dense codes or shorten the content. Try dark modules on a plain light background, then check for glare and ink spread.'],
      ['Inspect the final proof', 'Export SVG for scalable shapes or use PNG at its native resolution. Check that the code is square and the logo remains clear. Scan the printed proof and verify the destination or decoded text.'],
    ],
  },
];

export const information: Page[] = [
  {
    path: '/about', name: 'About QR it', title: 'About the Free QR it Generator | QR_it',
    description: 'Learn how QR it makes static QR codes and which features use an optional Google account.',
    intro: 'QR it is a free tool for turning everyday information into a scannable image.',
    sections: [
      ['Use the generator without an account', 'Create a code, adjust its colors and download PNG or SVG. The code stores the content directly. QR it does not operate a redirect or track scans.'],
      ['Return to a saved design', 'A Google account lets you save designs, download them again and review account activity. The default limit is 50 active codes. Deleting one frees its slot.'],
    ],
  },
  {
    path: '/privacy', name: 'Privacy policy', title: 'Privacy Policy for QR Codes and Account Data | QR_it',
    description: 'QR it does not sell your information to third parties. Create and download QR codes without signing in, or sign in to save them for later.',
    intro: 'We do not sell your information to third parties. You can create, customize and download QR codes without signing in. You only need an account to save codes for later or access your saved codes and history.',
    sections: [
      ['Creating and downloading a code', 'Your browser generates the QR code and processes your logo on your device. You can download a PNG or SVG without sending the QR content or logo to us. Refreshing the page clears your draft. Files you download stay on your device.'],
      ['When you choose to save', 'Signing in does not save your draft. When you choose Save, we store the label, QR content, style settings, generated images and any cropped logo so you can download the code again.'],
      ['Your account', 'We use Google sign-in through Firebase. When you use account features, we store your account ID, email address, display name, profile image address and login times.'],
      ['Sensitive information', 'A Wi-Fi code can reveal its password to anyone with the image. Saving it stores the password in the QR content and images. Wi-Fi history hides these details. Older records may still contain previews.'],
      ['Deletion and retention', 'Deleting a saved design removes its active database record and requests removal of its files. It does not remove downloaded copies, the account or its activity history. History may retain titles and content excerpts. The app shows up to 200 events and has no automatic expiry for stored records.'],
      ['Optional usage counts', 'If the footer offers usage reporting, it starts off. Checking the box saves your choice in this browser and allows tool and action names and export format to be sent for counting. The report excludes QR content, logos and account identifiers. Uncheck the box to stop future reports.'],
      ['Browser settings and requests', 'Your browser can store a theme preference and Firebase sign-in state. The editor loads no ads. Loading the site and using account features involves network requests. For help, see Support and keep private details out of public reports.'],
    ],
  },
  {
    path: '/terms', name: 'Terms of use', title: 'Using QR it and Sharing Codes | QR_it',
    description: 'Read the conditions for creating and sharing QR codes, using logos and managing an optional QR it account.',
    intro: 'Use QR it only for content and destinations you have permission to share.',
    sections: [
      ['Share responsibly', 'Do not use codes for deception, impersonation, harmful links or unauthorized access. Obtain permission before using someone else’s logo, contact details or network information.'],
      ['Check your output', 'Inspect the encoded content, scan the finished image and test printed material before distributing it. Scanning depends on the design, device and viewing conditions. Website destinations are controlled by their operators.'],
      ['Keep your own copies', 'Account storage is limited. Keep a copy of important files and protect access to your Google account. You can delete an active design in My QR Codes.'],
    ],
  },
  {
    path: '/support', name: 'Help and support', title: 'QR it Support – Scanning, Downloads and Accounts | QR_it',
    description: 'Troubleshoot QR previews, downloads, unreadable prints, Google sign-in and saved code limits.',
    intro: 'Start with the symptom below. Use a harmless sample when reproducing an issue.',
    sections: [
      ['The preview is blank', 'Fill in the required fields and wait for the preview. If the message is too large, shorten it. For an unreadable logo, try a small square PNG.'],
      ['The download will not scan', 'Try Classic Ink, square modules and no logo. Check the full border and compare the image on screen with a printed copy.'],
      ['I cannot save', 'Check that the Google popup is allowed and that you chose the expected account. If the account is full, download a copy of an older design and delete it to free a slot.'],
      ['Report a problem', 'For a reproducible bug, include the browser, device and steps in the project issue tracker. Reports are public. Never include passwords, private QR images, account details or access tokens.'],
    ],
  },
];

export const accounts: Page[] = (['saved', 'history'] as const).map(account => {
  const name = account === 'saved' ? 'My Saved QR Codes' : 'Generation History';
  return { path: '/app/' + account, name, account, title: name + ' | QR_it',
    description: 'Sign in to view your QR it account.', intro: 'Sign in to continue.', sections: [] };
});

export const pages = [...tools, ...guides, ...information, ...accounts];
