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
        policy.AllowAnyOrigin()  // Kim gelirse gelsin kabul et
              .AllowAnyMethod()  // Her türlü isteğe izin ver
              .AllowAnyHeader();
    });
});

var app = builder.Build();

// Geliştirme modunda arayüz göster
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();

// --- İZNİ AKTİF ET ---
app.UseCors("ReactIzni"); // Yukarıda tanımladığımız izni uygula
app.MapControllers();

app.Run();