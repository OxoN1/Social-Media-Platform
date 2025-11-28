using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

var builder = WebApplication.CreateBuilder(args);

// Gerekli servisler
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddHttpClient();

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
    // Not: Controller'lar ve diğer kod MyDatabaseConnection anahtarını kullanıyor.
    // Burada da aynı anahtarı kullanalım.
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