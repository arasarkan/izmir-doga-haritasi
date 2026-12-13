// Quiz soruları. Doğru cevaplar (c) yalnızca sunucuda kalır; tarayıcıya gönderilmez.
// Her soru: q (soru), a (4 seçenek), c (doğru seçeneğin sırası, 0'dan), e (açıklama). Metinler tr + en.
'use strict';

const Q = (tr, en) => ({ tr, en });

module.exports = [
  {
    id: 'kuslar',
    title: Q("Gediz'in kanatlıları", 'Wings of Gediz'),
    blurb: Q('Flamingolar, karabataklar ve İzmir Kuş Cenneti.', 'Flamingos, cormorants and the İzmir Bird Paradise.'),
    questions: [
      {
        q: Q('İzmir Kuş Cenneti hangi nehrin deltasındadır?', 'The İzmir Bird Paradise lies in the delta of which river?'),
        a: [Q('Gediz', 'Gediz'), Q('Küçük Menderes', 'Küçük Menderes'), Q('Bakırçay', 'Bakırçay'), Q('Büyük Menderes', 'Büyük Menderes')],
        c: 0,
        e: Q("Gediz Deltası, Çiğli'deki Kuş Cenneti'ni de içine alan, Türkiye'nin en önemli sulak alanlarından biri.", 'The Gediz Delta, which includes the Bird Paradise in Çiğli, is one of Türkiye’s most important wetlands.'),
      },
      {
        q: Q('Flamingolara pembe rengini veren nedir?', 'What gives flamingos their pink colour?'),
        a: [Q('Yedikleri küçük karides ve alglerdeki pigmentler', 'Pigments in the tiny shrimp and algae they eat'), Q('Güneşte yanmaları', 'Sunburn'), Q('Tüylerine bulaşan çamur', 'Mud on their feathers'), Q('Doğuştan gelen bir boya', 'A dye they are born with')],
        c: 0,
        e: Q('Karotenoid denen pigmentler besinlerinden gelir. Yavrular gri tüylü doğar, pembeleşmeleri yıllar alır.', 'Pigments called carotenoids come from their food. Chicks hatch grey and take years to turn pink.'),
      },
      {
        q: Q('Flamingo yuvası nasıldır?', 'What does a flamingo nest look like?'),
        a: [Q('Çamurdan yapılmış küçük bir tepecik', 'A small mound built of mud'), Q('Ağaç tepesinde dallardan bir yuva', 'A twig nest high in a tree'), Q('Kayalıkta bir oyuk', 'A hollow in a cliff'), Q('Kumda sığ bir çukur', 'A shallow scrape in sand')],
        c: 0,
        e: Q('Çamuru gagalarıyla yığarlar ve tepesine genellikle tek bir yumurta bırakırlar.', 'They pile up mud with their bills and usually lay a single egg on top.'),
      },
      {
        q: Q('Gediz Deltası hangi uluslararası sözleşmeyle korunan bir sulak alandır?', 'The Gediz Delta is a wetland protected under which international convention?'),
        a: [Q('Ramsar', 'Ramsar'), Q('Kyoto', 'Kyoto'), Q('Paris', 'Paris'), Q('Montreal', 'Montreal')],
        c: 0,
        e: Q('Ramsar Sözleşmesi, uluslararası öneme sahip sulak alanları korumak için imzalandı.', 'The Ramsar Convention protects wetlands of international importance.'),
      },
      {
        q: Q('Suya dalıp balık avlayan, sonra kanatlarını açıp kurutan kuş hangisi?', 'Which bird dives for fish, then spreads its wings out to dry?'),
        a: [Q('Karabatak', 'Cormorant'), Q('Flamingo', 'Flamingo'), Q('Leylek', 'Stork'), Q('Serçe', 'Sparrow')],
        c: 0,
        e: Q('Karabatağın tüyleri suyu tam itmez; bu onu iyi bir dalgıç yapar ama dalıştan sonra kurulanması gerekir.', 'Cormorant feathers don’t fully repel water. That makes them good divers, but they need to dry off afterwards.'),
      },
    ],
  },
  {
    id: 'deniz',
    title: Q("Ege'nin derinlikleri", 'Aegean depths'),
    blurb: Q('Caretta, Akdeniz foku ve deniz çayırları.', 'Loggerheads, monk seals and seagrass.'),
    questions: [
      {
        q: Q("Caretta caretta'nın Türkçe adı nedir?", 'What is Caretta caretta called in English?'),
        a: [Q('İribaş deniz kaplumbağası', 'Loggerhead sea turtle'), Q('Yeşil deniz kaplumbağası', 'Green sea turtle'), Q('Deri sırtlı kaplumbağa', 'Leatherback turtle'), Q('Tosbağa', 'Tortoise')],
        c: 0,
        e: Q('Yumurtalarını kumsallara bırakan, nesli tehlike altındaki bir deniz kaplumbağası.', 'A threatened sea turtle that lays its eggs on sandy beaches.'),
      },
      {
        q: Q('Deniz kaplumbağası yavrularının dişi mi erkek mi olacağını ne belirler?', 'What decides whether sea turtle hatchlings are female or male?'),
        a: [Q('Yuvadaki kumun sıcaklığı', 'The temperature of the sand in the nest'), Q('Annenin yaşı', 'The mother’s age'), Q("Ay'ın evresi", 'The phase of the Moon'), Q('Yumurtanın büyüklüğü', 'The size of the egg')],
        c: 0,
        e: Q('Sıcak kumdan çoğunlukla dişi, serin kumdan çoğunlukla erkek yavru çıkar.', 'Warm sand produces mostly females, cooler sand mostly males.'),
      },
      {
        q: Q('Nesli tehlike altındaki Akdeniz foku İzmir’de özellikle nerede görülür?', 'Where in İzmir are endangered Mediterranean monk seals especially seen?'),
        a: [Q('Karaburun kıyılarında', 'Along the Karaburun coast'), Q("Gediz Deltası'nın tatlı sularında", 'In the fresh water of the Gediz Delta'), Q("Bozdağlar'da", 'In the Bozdağlar mountains'), Q("Homeros Vadisi'nde", 'In Homeros Valley')],
        c: 0,
        e: Q("Karaburun'un mağaralı, sakin kıyıları Akdeniz foklarının sığınaklarından biri.", 'Karaburun’s quiet coast with sea caves is one of the monk seal’s refuges.'),
      },
      {
        q: Q('Posidonia (deniz çayırı) nedir?', 'What is Posidonia (Neptune grass)?'),
        a: [Q('Denizde yaşayan çiçekli bir bitki', 'A flowering plant that lives in the sea'), Q('Bir yosun türü', 'A type of seaweed'), Q('Bir mercan', 'A coral'), Q('Bir sünger', 'A sponge')],
        c: 0,
        e: Q('Alg değil, gerçek bir çiçekli bitki. Denizi oksijenlendirir ve birçok balığa yuva olur.', 'Not an alga but a true flowering plant. It oxygenates the sea and shelters many fish.'),
      },
      {
        q: Q('Denizdeki plastik poşetler kaplumbağalar için neden özellikle tehlikelidir?', 'Why are plastic bags in the sea especially dangerous for turtles?'),
        a: [Q('Denizanasına benzedikleri için yutulabilirler', 'They look like jellyfish, so turtles swallow them'), Q('Suyu ısıttıkları için', 'They heat the water'), Q('Kumu renklendirdikleri için', 'They colour the sand'), Q('Tehlikeli değiller', 'They aren’t dangerous')],
        c: 0,
        e: Q('Denizanası avlayan kaplumbağalar poşeti besin sanıp yutabiliyor.', 'Turtles that hunt jellyfish can mistake a bag for food.'),
      },
    ],
  },
  {
    id: 'bitkiler',
    title: Q('Zeytin, çam ve maki', 'Olive, pine and maquis'),
    blurb: Q("Ege'nin yeşil dokusu.", 'The green fabric of the Aegean.'),
    questions: [
      {
        q: Q('Bir zeytin ağacı ne kadar yaşayabilir?', 'How long can an olive tree live?'),
        a: [Q('Yüzlerce, hatta binlerce yıl', 'Hundreds, even thousands of years'), Q('En fazla 20 yıl', 'At most 20 years'), Q('Yaklaşık 50 yıl', 'About 50 years'), Q('Tek bir mevsim', 'A single season')],
        c: 0,
        e: Q("Akdeniz'de yaşı bin yılı aştığı düşünülen zeytin ağaçları var.", 'Some olive trees around the Mediterranean are thought to be over a thousand years old.'),
      },
      {
        q: Q("Ege'de çok yaygın olan kızılçamın bilimsel adı nedir?", 'What is the scientific name of the Turkish red pine, common around the Aegean?'),
        a: [Q('Pinus brutia', 'Pinus brutia'), Q('Pinus sylvestris', 'Pinus sylvestris'), Q('Cedrus libani', 'Cedrus libani'), Q('Abies cilicica', 'Abies cilicica')],
        c: 0,
        e: Q('Pinus sylvestris sarıçam, Cedrus libani Toros sediri, Abies cilicica Toros göknarıdır.', 'Pinus sylvestris is Scots pine, Cedrus libani is cedar of Lebanon, Abies cilicica is Cilician fir.'),
      },
      {
        q: Q('"Maki" nedir?', 'What is "maquis"?'),
        a: [Q('Yaz kuraklığına dayanıklı, her dem yeşil Akdeniz çalılığı', 'Evergreen Mediterranean scrub that survives summer drought'), Q('Bir çam hastalığı', 'A pine disease'), Q('Bir sulak alan bitkisi', 'A wetland plant'), Q('Bir kaktüs türü', 'A kind of cactus')],
        c: 0,
        e: Q('Kermes meşesi, sakız ağacı, defne ve kocayemiş maki bitkilerinden bazılarıdır.', 'Kermes oak, mastic, bay laurel and strawberry tree are typical maquis plants.'),
      },
      {
        q: Q('Bir türün "endemik" olması ne demektir?', 'What does it mean for a species to be "endemic"?'),
        a: [Q('Doğal olarak yalnızca belli bir bölgede yaşaması', 'It lives naturally only in a particular region'), Q('Neslinin tükenmiş olması', 'It is extinct'), Q('Başka bir ülkeden getirilmiş olması', 'It was brought from another country'), Q('Her yerde çok yaygın olması', 'It is very common everywhere')],
        c: 0,
        e: Q('Türkiye, binlerce endemik bitki türüyle bu açıdan çok zengin bir ülke.', 'Türkiye is very rich in endemic plants, with thousands of species found nowhere else.'),
      },
      {
        q: Q('Arılar bitkiler için en çok ne yapar?', 'What do bees mostly do for plants?'),
        a: [Q('Tozlaşmayı sağlar', 'They pollinate them'), Q('Yapraklarını yer', 'They eat the leaves'), Q('Toprağı havalandırır', 'They aerate the soil'), Q('Gölge yapar', 'They give shade')],
        c: 0,
        e: Q('Çiçekten çiçeğe polen taşıyarak meyve ve tohum oluşmasına yardım ederler.', 'By carrying pollen from flower to flower, they help plants make fruit and seeds.'),
      },
    ],
  },
  {
    id: 'sehir',
    title: Q('Şehirdeki komşularımız', 'Our city neighbours'),
    blurb: Q('Kirpiler, yarasalar ve bahçeler.', 'Hedgehogs, bats and gardens.'),
    questions: [
      {
        q: Q('Bahçende bir kirpi gördün. Ona hangisini vermek doğru olmaz?', 'You spot a hedgehog in your garden. Which of these should you NOT give it?'),
        a: [Q('İnek sütü', 'Cow’s milk'), Q('Sığ bir kapta temiz su', 'Clean water in a shallow dish'), Q('Hiçbir şey vermeden izlemek', 'Nothing, just watch'), Q('Biraz kedi maması', 'A little cat food')],
        c: 0,
        e: Q('Kirpiler sütteki laktozu sindiremez; süt onları hasta edebilir.', 'Hedgehogs can’t digest the lactose in milk; it can make them ill.'),
      },
      {
        q: Q('Türkiye’deki yarasaların çoğu şehirde ne işe yarar?', 'What do most bats in Türkiye do for a city?'),
        a: [Q('Gece çok sayıda böcek yerler', 'They eat lots of insects at night'), Q('İnsanlardan kan emerler', 'They drink human blood'), Q('Çiçek dikerler', 'They plant flowers'), Q('Hiçbir işe yaramazlar', 'Nothing useful')],
        c: 0,
        e: Q('Tek bir yarasa bir gecede yüzlerce sivrisinek ve güve yiyebilir.', 'A single bat can eat hundreds of mosquitoes and moths in one night.'),
      },
      {
        q: Q('Yerde tüylenmiş ama henüz iyi uçamayan bir kuş yavrusu gördün. Çoğu zaman en iyisi nedir?', 'You find a feathered young bird on the ground that can’t fly well yet. What’s usually best?'),
        a: [Q('Kedilerden uzak tutup anne babasının beslemesine izin vermek', 'Keep cats away and let its parents keep feeding it'), Q('Hemen eve götürmek', 'Take it home right away'), Q('Islatılmış ekmek vermek', 'Feed it soaked bread'), Q('Zorla yuvaya geri koymaya çalışmak', 'Force it back into a nest')],
        c: 0,
        e: Q('Bu yaştaki yavrular uçmayı yerde öğrenir; anne babası genellikle yakındadır. Yaralıysa bir uzmana haber ver.', 'Fledglings learn to fly from the ground and their parents are usually nearby. If it’s injured, contact an expert.'),
      },
      {
        q: Q('iNaturalist’te "araştırma düzeyi" bir gözlem ne demektir?', 'What does a "research grade" observation on iNaturalist mean?'),
        a: [Q('Topluluk tür tanımında uzlaşmış; fotoğraf, tarih ve konumu var', 'The community agrees on the species, and it has a photo, date and location'), Q('Bir üniversite yüklemiş', 'A university uploaded it'), Q('Ücretli bir üyenin gözlemi', 'It’s from a paid member'), Q('Laboratuvarda doğrulanmış', 'It was confirmed in a lab')],
        c: 0,
        e: Q('Bu kayıtlar GBIF gibi bilimsel veri tabanlarına da aktarılır. Bu haritadaki verilerin çoğu da böyle.', 'These records are also shared with scientific databases such as GBIF, like much of the data on this map.'),
      },
      {
        q: Q('Bir bahçede doğaya en çok ne yardım eder?', 'What helps nature most in a garden?'),
        a: [Q('Yerli bitkiler dikmek ve tarım ilacı kullanmamak', 'Planting native species and avoiding pesticides'), Q('Her yeri betonlamak', 'Paving everything over'), Q('Işıkları bütün gece açık bırakmak', 'Leaving lights on all night'), Q('Düşen yaprakları yakmak', 'Burning fallen leaves')],
        c: 0,
        e: Q('Yerli bitkiler yerli böcekleri, onlar da kuşları besler.', 'Native plants feed native insects, which in turn feed birds.'),
      },
    ],
  },
  {
    id: 'temel',
    title: Q('Biyoçeşitlilik 101', 'Biodiversity 101'),
    blurb: Q('BIOCORE sezonunun temel kavramları.', 'Core ideas behind the BIOCORE season.'),
    questions: [
      {
        q: Q('Biyoçeşitlilik neyi kapsar?', 'What does biodiversity include?'),
        a: [Q('Genlerin, türlerin ve ekosistemlerin çeşitliliğini', 'Variety of genes, species and ecosystems'), Q('Yalnızca hayvan sayısını', 'Only the number of animals'), Q('Yalnızca ağaçları', 'Only trees'), Q('Yalnızca nesli tükenmiş türleri', 'Only extinct species')],
        c: 0,
        e: Q('Bir türün içindeki genetik farklılıklar da biyoçeşitliliğin parçasıdır.', 'Genetic differences within a species are part of biodiversity too.'),
      },
      {
        q: Q('"İstilacı yabancı tür" ne demektir?', 'What is an "invasive alien species"?'),
        a: [Q('Doğal alanı dışına taşınıp yerli türlere zarar veren tür', 'A species moved outside its natural range that harms native species'), Q('Her yıl göç eden tür', 'A species that migrates every year'), Q('Çok renkli bir tür', 'A very colourful species'), Q('Koruma altındaki bir tür', 'A protected species')],
        c: 0,
        e: Q('Bu haritada "Yabancı tür" etiketiyle gösterilen türlerin bazıları bu gruba girer.', 'Some species tagged "Introduced" on this map fall into this group.'),
      },
      {
        q: Q('Besin zincirinde "üretici" olanlar kimlerdir?', 'Who are the "producers" in a food chain?'),
        a: [Q('Fotosentez yapan bitkiler ve algler', 'Plants and algae that photosynthesise'), Q('Yırtıcı hayvanlar', 'Predators'), Q('Mantarlar', 'Fungi'), Q('Böcekler', 'Insects')],
        c: 0,
        e: Q('Mantarlar ise çoğunlukla ayrıştırıcıdır: ölü maddeyi toprağa geri kazandırırlar.', 'Fungi are mostly decomposers: they return dead material to the soil.'),
      },
      {
        q: Q('IUCN Kırmızı Listesi neyi gösterir?', 'What does the IUCN Red List show?'),
        a: [Q('Türlerin nesli tükenme riskini', 'How at risk of extinction species are'), Q('En pahalı hayvanları', 'The most expensive animals'), Q('En güzel çiçekleri', 'The prettiest flowers'), Q('Avlanabilecek türleri', 'Which species can be hunted')],
        c: 0,
        e: Q('Bu sitede "Koruma altında" rozeti alan türler bu tür risk listelerine dayanır.', 'Species with the "Protected" badge on this site are based on risk lists like this.'),
      },
      {
        q: Q('Habitat parçalanması nedir?', 'What is habitat fragmentation?'),
        a: [Q('Yol ve yapılarla yaşam alanlarının küçük parçalara bölünmesi', 'Roads and buildings breaking habitats into small pieces'), Q('Ağaçların kesilip yeniden dikilmesi', 'Cutting down and replanting trees'), Q('Hayvanların kış uykusuna yatması', 'Animals hibernating'), Q('Bir türün yeni bir yere göç etmesi', 'A species migrating somewhere new')],
        c: 0,
        e: Q('Parçalara ayrılan alanlarda hayvanlar eş, besin ve yuva bulmakta zorlanır.', 'In fragmented areas animals struggle to find mates, food and shelter.'),
      },
    ],
  },
];
