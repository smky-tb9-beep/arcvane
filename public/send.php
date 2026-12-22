<?php
// Arcstead Studio enquiry mailer for Hostinger (or any PHP host).
// Build the site with PUBLIC_FORM_ENDPOINT=/send.php and set CONTACT_TO below.
declare(strict_types=1);

const CONTACT_TO = 'arcsteadstudio@gmail.com';      // where enquiries are delivered
const CONTACT_FROM = 'no-reply@arcsteadstudio.com'; // must be a mailbox on your own domain

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function reply(int $code, bool $ok, string $error = ''): void {
    http_response_code($code);
    echo json_encode($ok ? ['ok' => true] : ['ok' => false, 'error' => $error]);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') reply(405, false, 'POST only');

// Honeypot: bots fill the hidden "website" field. Pretend success.
if (!empty($_POST['website'])) reply(200, true);

$field = static function (string $k, int $max): string {
    $v = trim((string)($_POST[$k] ?? ''));
    $v = str_replace(["\r", "\0"], '', $v);
    return mb_substr($v, 0, $max);
};

$name = $field('name', 120);
$email = $field('email', 200);
$company = $field('company', 200);
$country = $field('country', 120);
$services = $field('services', 300);
$timeline = $field('timeline', 40);
$description = $field('description', 2000);

if (mb_strlen($name) < 2 || !filter_var($email, FILTER_VALIDATE_EMAIL) || $country === '' || $services === '' || mb_strlen($description) < 20) {
    reply(422, false, 'Please complete all required fields.');
}

// Header injection guard: single-line values only.
foreach ([$name, $email] as $v) {
    if (preg_match('/[\n\r]/', $v)) reply(400, false, 'Invalid input.');
}

$body = "New project enquiry\n\n"
    . "Name: $name\nEmail: $email\nCompany: $company\nCountry: $country\n"
    . "Services: $services\nTimeline: $timeline\n\n$description\n";

$headers = [
    'From: Arcstead Studio website <' . CONTACT_FROM . '>',
    'Reply-To: ' . $email,
    'Content-Type: text/plain; charset=utf-8',
];

$sent = mail(CONTACT_TO, '=?UTF-8?B?' . base64_encode("New project enquiry — $name") . '?=', $body, implode("\r\n", $headers));
$sent ? reply(200, true) : reply(500, false, 'Mail could not be sent.');
