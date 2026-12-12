#!/usr/bin/perl
# Builds the Croatian pages in hr/ from the English pages and i18n/hr-text.tsv.
#   perl i18n/build-hr.pl        (run from the site folder)
# The English pages stay the source: change them, add any new text to hr-text.tsv, run this again.
# It also makes sure each English page links to its Croatian copy (hreflang) and loads lang.js.
use strict;
use warnings;
use utf8;
use open qw(:std :encoding(UTF-8));

my @PAGES = qw(index.html about.html regular.html pro.html apply.html app.html privacy.html holiday.html);
my %IS_PAGE = map { $_ => 1 } @PAGES;
my $SITE = 'https://brunozgela.com/';

# Text that stays the same in Croatian (names, brand, email).
my %KEEP = map { $_ => 1 } ('BRUNO ZGELA COACHING', 'Coaching PRO', 'Coaching REGULAR',
  'bruno.calicoach@gmail.com', 'PROGRAM', 'PRO', '(PRO)', 'REGULAR');

# Alt texts, placeholders and labels inside tags.
my %ATTR = (
  'Bruno doing dips on parallel bars' => 'Bruno radi propadanja na razboju',
  'Bruno on the podium with a medal' => 'Bruno na postolju s medaljom',
  'Bruno showing torn palms from training' => 'Bruno pokazuje dlanove izranjene od treninga',
  'Bruno today' => 'Bruno danas',
  'Young Bruno training on outdoor street workout bars' => 'Mladi Bruno trenira na vanjskim street workout šipkama',
  'Close' => 'Zatvori',
  'Email address' => 'E-mail adresa',
  'First name' => 'Ime',
  'Message' => 'Poruka',
  'Your name' => 'Tvoje ime',
  'Back to home page' => 'Natrag na početnu stranicu',
  'Subscription length' => 'Trajanje pretplate',
  'A free 2-week calisthenics plan for the holidays: test yourself, train 3 times a week at your level, and retest to see your progress.'
    => 'Besplatni 2-tjedni calisthenics plan za blagdane: testiraj se, treniraj 3 puta tjedno na svojoj razini i ponovi test da vidiš napredak.',
  'Free Holiday Calisthenics Challenge | Bruno Zgela Coaching' => 'Besplatni blagdanski calisthenics izazov | Bruno Zgela Coaching',

  # Page descriptions and share-preview titles (<meta content="...">)
  '1-on-1 online calisthenics coaching with Bruno Zgela: a personal training plan, weekly feedback and nutrition guidance, wherever you train.'
    => '1-na-1 online calisthenics coaching s Brunom Zgelom: osobni plan treninga, tjedne povratne informacije i smjernice za prehranu, gdje god treniraš.',
  'Meet Bruno Zgela, the coach behind Bruno Zgela Coaching: how calisthenics changed his life, and how he now helps others build strength through it.'
    => 'Upoznaj Bruna Zgelu, trenera iza Bruno Zgela Coachinga: kako mu je calisthenics promijenio život i kako danas pomaže drugima da kroz njega izgrade snagu.',
  'Coaching REGULAR: a personal calisthenics training plan, weekly training feedback and check-ins, coach availability 3 times a week and basic nutrition guidance.'
    => 'Coaching REGULAR: osobni calisthenics plan treninga, tjedne povratne informacije i check-inovi, dostupnost trenera 3 puta tjedno i osnovne smjernice za prehranu.',
  'Coaching PRO: a personal calisthenics training plan plus a nutrition plan with customisable sample menus, coach availability 5 times a week and weekly feedback.'
    => 'Coaching PRO: osobni calisthenics plan treninga uz plan prehrane s prilagodljivim primjerima jelovnika, dostupnost trenera 5 puta tjedno i tjedne povratne informacije.',
  'Apply for 1-on-1 calisthenics coaching with Bruno Zgela. A short form about your goals and experience, so your plan fits you from day one.'
    => 'Prijavi se za 1-na-1 calisthenics coaching s Brunom Zgelom. Kratki obrazac o tvojim ciljevima i iskustvu, kako bi ti plan odgovarao od prvog dana.',
  'About Me | Bruno Zgela Coaching' => 'O meni | Bruno Zgela Coaching',
  'Regular Plan | Bruno Zgela Coaching' => 'Plan REGULAR | Bruno Zgela Coaching',
  'Pro Plan | Bruno Zgela Coaching' => 'Plan PRO | Bruno Zgela Coaching',
  'Coaching Application | Bruno Zgela Coaching' => 'Prijava za coaching | Bruno Zgela Coaching',
  'How Bruno Zgela Coaching collects, uses and protects your personal data, and your rights under the GDPR.'
    => 'Kako Bruno Zgela Coaching prikuplja, koristi i štiti tvoje osobne podatke te koja su tvoja prava prema GDPR-u.',
  'Privacy Policy | Bruno Zgela Coaching' => 'Pravila privatnosti | Bruno Zgela Coaching',
  'Email' => 'E-mail',
  'Every 1-on-1 coaching client gets my coaching app: your weekly plan on your phone, set-by-set logging, my feedback on every workout, progress tracking and, in PRO, meal plans you can swap and an automatic shopping list.'
    => 'Svaki klijent 1-na-1 coachinga dobiva moju coaching aplikaciju: tjedni plan na mobitelu, bilježenje svake serije, moju povratnu informaciju za svaki trening, praćenje napretka i, u PRO planu, planove prehrane koje možeš mijenjati i automatski popis za kupnju.',
);

# Messages written by the pages' scripts (exact text inside the quotes).
my %SCRIPT = (
  'Sending...' => 'Šaljem...',
  "Thanks! Your message has been sent. I'll get back to you soon." => 'Hvala! Tvoja poruka je poslana. Javit ću ti se uskoro.',
  'Sorry, your message could not be sent. Please email me at bruno.calicoach@gmail.com.' => 'Nažalost, poruku nije bilo moguće poslati. Piši mi na bruno.calicoach@gmail.com.',
  'Send' => 'Pošalji',
  'Sorry, your application could not be sent. Your answers are still here, so please try again, or email me at bruno.calicoach@gmail.com.' => 'Nažalost, prijavu nije bilo moguće poslati. Tvoji odgovori su i dalje ovdje, pa pokušaj ponovno ili mi piši na bruno.calicoach@gmail.com.',
);

sub norm { my $s = shift; $s =~ s/\s+/ /g; $s =~ s/^ | $//g; return $s; }

# ---------- Read the reviewed Croatian text ----------
my %TEXT;
open(my $tsv, '<', 'i18n/hr-text.tsv') or die "Cannot read i18n/hr-text.tsv: $!";
while (my $line = <$tsv>) {
  $line =~ s/\r?\n$//;
  next if $line =~ /^#/ || $line !~ /\t/;
  my ($en, $hr) = split /\t/, $line, 2;
  $TEXT{norm($en)} = $hr;
}
close $tsv;

my %used;
my @missing;

sub translate_text {
  my ($text, $page) = @_;
  my $key = norm($text);
  return $text if $key eq '' || $key =~ /^[\d€+.,:·%\/\-–— ]*$/ || $key =~ /^\P{L}*$/;
  return $text if $KEEP{$key};
  if (exists $TEXT{$key}) {
    $used{$key} = 1;
    my ($lead) = $text =~ /^(\s*)/;
    $lead = '' if $TEXT{$key} =~ /^[,.:;!?)]/;   # no space before punctuation (": ponavljanja")
    my ($trail) = $text =~ /(\s*)$/;
    return $lead . $TEXT{$key} . $trail;
  }
  push @missing, "$page: $key";
  return $text;
}

# Text inside the phone mockups: the Croatian app's own wording (coaching-hr.js).
my %PHONE = (
  'This week' => 'Ovaj tjedan', 'Week 6' => 'Tjedan 6', 'done' => 'gotovo',
  '1 workout to go this week.' => 'Još 1 trening ovaj tjedan.',
  'DAY 1' => 'DAN 1', 'DAY 2' => 'DAN 2', 'DAY 3' => 'DAN 3', 'DAY 4' => 'DAN 4',
  '✓ Done' => '✓ Gotovo', 'Done' => 'Gotovo',
  '5 exercises' => '5 vježbi', '4 exercises' => '4 vježbe',
  'Feedback from Bruno' => 'Povratna informacija od Brune',
  'Training' => 'Trening', 'Progress' => 'Napredak', 'Nutrition' => 'Prehrana', 'Shopping' => 'Kupnja', 'Lifestyle' => 'Navike',
  'Week 6 · 23 – 29 Nov' => 'Tjedan 6 · 23. – 29. stu',
  'Rest' => 'Odmor', 'SETS' => 'SERIJE', 'REPS' => 'PONAVLJANJA', 'WEIGHT' => 'KILAŽA', 'REST' => 'ODMOR',
  'Last time: 6, 6, 5, 5 @ 12.5 kg · RPE 8' => 'Prošli put: 6, 6, 5, 5 @ 12,5 kg · RPE 8',
  'Bruno: elbows close, full lockout at the top.' => 'Bruno: laktovi uz tijelo, potpuno ispruži ruke na vrhu.',
  'Ready in 2:00' => 'Spreman za 2:00', 'You can start when ready' => 'Možeš krenuti kad budeš spreman',
  'WEEKLY AVERAGE' => 'TJEDNI PROSJEK',
  '−0.41 kg this week' => '−0,41 kg ovaj tjedan', '≈ −450 kcal a day' => '≈ −450 kcal dnevno',
  'Grey: daily weigh-ins · Teal: weekly average' => 'Sivo: dnevna vaganja · Tirkizno: tjedni prosjek',
  '16 – 22 Nov' => '16. – 22. stu', '9 – 15 Nov' => '9. – 15. stu', '2 – 8 Nov' => '2. – 8. stu',
  'Weekly check-in' => 'Tjedni check-in', 'Due' => 'Na redu',
  'Measurements · Progress photos' => 'Mjere · Fotografije napretka',
  'Meal plan' => 'Plan prehrane', 'Carbs' => 'Ugljikohidrati', 'Protein' => 'Proteini', 'Fat' => 'Masti',
  'Breakfast' => 'Doručak', 'Lunch' => 'Ručak',
  'Oats (rolled)' => 'Zobene pahuljice', 'Greek yogurt, 0%' => 'Grčki jogurt, 0 %', 'Greek yogurt, 0% fat' => 'Grčki jogurt, 0 % masti',
  'Blueberries' => 'Borovnice', 'Walnuts' => 'Orasi',
  'Instead of chicken breast' => 'Umjesto: pileća prsa',
  '200 g now. Each option keeps this meal on its calorie and macro target; the amount is adjusted for you.'
    => 'Sada 200 g. Svaka opcija drži ovaj obrok unutar cilja kalorija i makronutrijenata; količina se prilagodi sama.',
  'Turkey breast' => 'Pureća prsa', 'Tuna, canned in water' => 'Tuna, u vlastitom soku', 'Cod' => 'Bakalar',
  'Swap the whole meal' => 'Zamijeni cijeli obrok',
  'Use lunch from one of your other plans instead, same calories and macros.' => 'Uzmi ručak iz nekog drugog plana, uz iste kalorije i makronutrijente.',
  'Shopping list' => 'Popis za kupnju', 'ticked' => 'označeno', 'Everything for 7 days' => 'Sve za 7 dana', 'Your swaps included' => 'Uključene tvoje zamjene',
  'Vegetables' => 'Povrće', 'Broccoli' => 'Brokula', 'Tomato' => 'Rajčica', 'Meat, fish and eggs' => 'Meso, riba i jaja',
  'Chicken breast' => 'Pileća prsa', 'Salmon' => 'Losos', 'Grains, bread and potatoes' => 'Žitarice, kruh i krumpir',
  'Rice, white' => 'Riža, bijela', 'Potatoes' => 'Krumpir',
  'Daily steps' => 'Dnevni koraci', 'steps' => 'koraka', 'Goal reached, nice!' => 'Cilj postignut, odlično!',
  'This week: 7,950 a day on average' => 'Ovaj tjedan: prosječno 7.950 dnevno', 'Last 14 days' => 'Zadnjih 14 dana', 'of 8,000' => 'od 8.000',
  'Bright bars reached 8,000 steps.' => 'Svijetli stupci su dosegnuli 8.000 koraka.', 'Activity, steps and healthy habits' => 'Aktivnost, koraci i zdrave navike',
  'Sleep, daily movement, alcohol' => 'San, kretanje, alkohol', 'Your initial form' => 'Tvoj početni upitnik', 'Sent 3 Nov · View or update' => 'Poslano 3. stu · Pogledaj ili ažuriraj',
  # Plan content Bruno writes himself (exercise names, day titles) stays as written
  map { $_ => $_ } ('PUSH WEIGHTED + PULL', 'PULL WEIGHTED + PUSH', 'TECHNIQUE + LEGS + CORE', 'FULL BODY CIRCUIT', 'Weighted pull-ups', 'Bodyweight dips'),
);
my @phone_missing;
# Croatian number format: "81.1" -> "81,1", "2,230" -> "2.230"
sub hr_number {
  my $t = shift;
  $t =~ s/(\d),(\d{3})(?!\d)/$1\x{1}$2/g;
  $t =~ s/(\d)\.(\d)/$1,$2/g;
  $t =~ s/\x{1}/./g;
  return $t;
}
sub phone_text {
  my ($text, $page) = @_;
  my $key = norm($text);
  return $text if $key eq '' || $KEEP{$key};
  if ($key !~ /\p{L}/) { return hr_number($text); }
  my ($lead) = $text =~ /^(\s*)/; my ($trail) = $text =~ /(\s*)$/;
  if (exists $PHONE{$key}) { return $lead . $PHONE{$key} . $trail; }
  # "Meal: 780 kcal · P 58 · C 85 · F 18" -> "Obrok: 780 kcal · P 58 · UH 85 · M 18"
  if ($key =~ /^Meal: (\d+) kcal · P (\d+) · C (\d+) · F (\d+)$/) { return "${lead}Obrok: $1 kcal · P $2 · UH $3 · M $4$trail"; }
  # Amounts and units only ("1.4 kg", "−0.41 kg", "90 s", "kcal"): decimal comma
  if ($key =~ /^[\d.,\s−+–:≈@·%]*(?:kg|g|kcal|s|min|ml|RPE|KG|PRO)?[\d.,\s−+–]*$/) { (my $t = $text) =~ s/(\d)\.(\d)/$1,$2/g; return $t; }
  push @phone_missing, "$page: $key";
  return $text;
}

sub fix_paths {
  # Pages in hr/ sit one folder deeper: point images, styles and scripts one level up.
  my $tag = shift;
  $tag =~ s{\b(src|href)="(?!https?:|mailto:|tel:|#|data:|\.\./)([^"]+)"}{
    my ($attr, $url) = ($1, $2);
    my ($file) = $url =~ m{^([^?#]+)};
    $IS_PAGE{$file // ''} ? qq{$attr="$url"} : qq{$attr="../$url"};
  }ge;
  $tag =~ s{url\((['"]?)(?!https?:|data:|\.\./)(folder/)}{url($1../$2}g;
  return $tag;
}

sub translate_tag {
  my $tag = shift;
  $tag =~ s{\b(alt|placeholder|aria-label|title|content)="([^"]*)"}{
    exists $ATTR{$2} ? qq{$1="$ATTR{$2}"} : qq{$1="$2"}
  }ge;
  return fix_paths($tag);
}

sub head_links {
  my ($page) = @_;
  my $path = $page eq 'index.html' ? '' : $page;
  return qq{<link rel="alternate" hreflang="en" href="$SITE$path">\n}
       . qq{<link rel="alternate" hreflang="hr" href="${SITE}hr/$path">\n}
       . qq{<link rel="alternate" hreflang="x-default" href="$SITE$path">\n};
}

mkdir 'hr' unless -d 'hr';

for my $page (@PAGES) {
  open(my $in, '<', $page) or die "Cannot read $page: $!";
  local $/; my $html = <$in>; close $in;
  $html =~ s/\r//g;

  # English page: language links in <head>, switch script before </body>.
  my $en = $html;
  # Language links stay where the page already has them, otherwise they go before </head>.
  my $links_at = qq{<!--hreflang-->\n};
  $en =~ s{(?:<link rel="alternate" hreflang="[^"]+" href="[^"]*">\n)+}{$links_at};
  $en =~ s{<link rel="alternate" hreflang="[^"]+" href="[^"]*">\n}{}g;
  $en =~ s{</head>}{$links_at</head>} unless $en =~ /\Q$links_at\E/;
  $en =~ s{\Q$links_at\E}{head_links($page)}e;
  $en =~ s{<script src="lang\.js[^"]*"></script>\n}{}g;
  $en =~ s{</body>}{<script src="lang.js?v=1"></script>\n</body>};
  if ($en ne $html) {
    open(my $out, '>', $page) or die; print $out $en; close $out;
  }

  # Croatian copy.
  my $hr = '';
  # The phone mockups (<div class="phone">) show the app's own screens: in Croatian they use the
  # Croatian app's wording (%PHONE), with decimal commas. $phone counts the open <div>s inside one.
  my $phone = 0;
  for my $part (split /(<!--.*?-->|<script\b.*?<\/script>|<style\b.*?<\/style>|<[^>]+>)/s, $en) {
    next unless defined $part && length $part;
    if ($phone) {
      $phone++ if $part =~ /^<div\b/;
      $phone-- if $part =~ /^<\/div>/;
      $hr .= $part =~ /^</ ? fix_paths($part) : phone_text($part, $page);
    }
    elsif ($part =~ /^<div\b[^>]*\bclass="phone(?: [^"]*)?"/) { $phone = 1; $hr .= translate_tag($part); }
    elsif ($part =~ /^<!--/) { $hr .= $part; }
    elsif ($part =~ /^<script/) {
      my $script = $part;
      for my $en_text (keys %SCRIPT) {
        my $hr_text = $SCRIPT{$en_text};
        for my $q ("'", '"') {
          my $from = $q . $en_text . $q;
          my $to = $q eq "'" && $hr_text =~ /'/ ? '"' . $hr_text . '"' : $q . $hr_text . $q;
          $script =~ s/\Q$from\E/$to/g;
        }
      }
      $script =~ s{^(<script[^>]*>)}{fix_paths($1)}e;
      $hr .= $script;
    }
    elsif ($part =~ /^<style/) { $hr .= fix_paths($part); }
    elsif ($part =~ /^</) { $hr .= translate_tag($part); }
    else { $hr .= translate_text($part, $page); }
  }
  $hr =~ s{<html lang="en"}{<html lang="hr"};
  # The Croatian page is its own canonical page.
  $hr =~ s{<link rel="canonical" href="\Q$SITE\E(?!hr/)}{<link rel="canonical" href="${SITE}hr/};


  # Applications from the Croatian page say so in the email (the English form has no language question).
  if ($page eq 'apply.html') {
    $hr =~ s{(\n\s*<!-- [^\n]*spam bots -->)}{\n    <input type="hidden" name="Language" value="Croatian (applied on the Croatian page)">$1}
      or die "Spam-bot field not found in hr/apply.html";
  }
  $hr = "<!-- Generated by i18n/build-hr.pl from ../$page. Edit the English page and i18n/hr-text.tsv, then run it again. -->\n" . $hr
    unless $hr =~ /^<!-- Generated/;

  open(my $out, '>', "hr/$page") or die "Cannot write hr/$page: $!";
  print $out $hr;
  close $out;
  print "hr/$page written\n";
}

if (@missing) {
  print "\nText without a Croatian version (still English on the Croatian pages):\n";
  my %seen; print "  $_\n" for grep { !$seen{$_}++ } @missing;
} else {
  print "\nEvery piece of page text has a Croatian version.\n";
}
if (@phone_missing) {
  print "\nPhone mockup text without a Croatian version (add it to %PHONE in this file):\n";
  my %seen; print "  $_\n" for grep { !$seen{$_}++ } @phone_missing;
}
my @unused = grep { !$used{$_} } sort keys %TEXT;
if (@unused) {
  print "\nLines in hr-text.tsv not found on any page (English changed?):\n";
  print "  $_\n" for @unused;
}
