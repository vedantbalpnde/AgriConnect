require('dotenv').config();
const axios = require('axios');

async function testWeather() {
    const apiKey = process.env.OPENWEATHER_API_KEY;
    const city = 'Mumbai';
    
    console.log(`Testing OpenWeatherMap API with city: ${city}`);
    console.log(`API Key: ${apiKey ? 'Found' : 'Missing'}`);
    
    if (!apiKey) return;

    try {
        const url = `https://api.openweathermap.org/data/2.5/weather?q=${city}&units=metric&appid=${apiKey}`;
        const res = await axios.get(url);
        console.log('Success! API Response:');
        console.log(`Location: ${res.data.name}, ${res.data.sys.country}`);
        console.log(`Temp: ${res.data.main.temp}°C`);
        console.log(`Condition: ${res.data.weather[0].main}`);
    } catch (err) {
        console.error('Error fetching weather:', err.response ? err.response.data : err.message);
    }
}

testWeather();
