// Фото и новости школы. Чтобы поменять фото, положите файл в папку img и впишите его имя.
// Каждый текст: [по-русски, по-узбекски].
window.PHOTOS = [
  { img: 'img/class.jpg', text: ['Учебный кабинет', 'Oʻquv xonasi'] },
  { img: 'img/hall.jpg', text: ['Школьный коридор', 'Maktab yoʻlagi'] },
  { img: 'img/entrance.jpg', text: ['Главный вход', 'Asosiy kirish'] },
  { img: 'img/basketball.jpg', text: ['Баскетбол', 'Basketbol'] },
  { img: 'img/taekwondo.jpg', text: ['Таэквондо', 'Taekvondo'] },
  { img: 'img/football.jpg', text: ['Футбольное поле', 'Futbol maydoni'] },
];

// Новости-примеры: сверху самая свежая. sample: true добавляет пунктир к дате.
window.NEWS = [
  { sample: true, date: ['Пример, 20 января', 'Namuna, 20-yanvar'], img: 'img/football.jpg',
    title: ['Футбольная команда готовится к турниру', 'Futbol jamoasi turnirga tayyorlanmoqda'],
    text: ['Здесь будет рассказ о событии: кто играл, как прошло и когда следующий матч.', 'Bu yerda voqea haqida hikoya boʻladi: kim oʻynadi, qanday oʻtdi va keyingi oʻyin qachon.'] },
  { sample: true, date: ['Пример, 16 января', 'Namuna, 16-yanvar'], img: 'img/class.jpg',
    title: ['Олимпиада по математике', 'Matematika olimpiadasi'],
    text: ['Дата, участники и результаты.', 'Sana, ishtirokchilar va natijalar.'] },
  { sample: true, date: ['Пример, 11 января', 'Namuna, 11-yanvar'], img: 'img/entrance.jpg',
    title: ['День открытых дверей', 'Ochiq eshiklar kuni'],
    text: ['Когда прийти и что посмотреть.', 'Qachon kelish va nimalarni koʻrish mumkin.'] },
];
