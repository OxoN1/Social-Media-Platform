


var builder = WebApplication.CreateBuilder(args);

// Gerekli servisler
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// --- İZİN AYARI (CORS) ---
builder.Services.AddCors(options =>
{
    options.AddPolicy("ReactIzni", policy =>
    {
        policy.AllowAnyOrigin()
            .AllowAnyMethod()
            .AllowAnyHeader();
    });
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();

// --- İZNİ AKTİF ET ---
app.UseCors("ReactIzni");
app.MapControllers();

try 
{
    // 1. appsettings.json dosyasından bağlantı bilgisini okuyoruz
    // (Böylece DbKurulum içinde elle şifre yazmana gerek kalmaz)
    string connString = builder.Configuration.GetConnectionString("MyConnection");

    // 2. Sınıf ismini 'Database' yerine 'DbKurulum' yaptık
    // ve okuduğumuz şifreyi ona gönderdik.
    Database.Baslat(connString);
}
catch (Exception ex)
{
    Console.WriteLine($"--> Veritabanı hatası: {ex.Message}");
}


app.Run();