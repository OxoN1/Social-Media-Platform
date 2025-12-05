using Microsoft.AspNetCore.Mvc;
using MySql.Data.MySqlClient;

[Route("api/[controller]")]
[ApiController]

public class ActivitiesController: ControllerBase
{
    private readonly HttpClient _httpClient;
    private readonly IConfiguration _config;

    public ActivitiesController(HttpClient httpClient, IConfiguration config)
    {
        _httpClient = httpClient;
        _config = config;
    }

    [HttpGet("recent-activities/{userId}")]
    public async Task<IActionResult> GetRecentActivities(int userId)
    {
        var connectionString = _config.GetConnectionString("MyDatabaseConnection");
        if (string.IsNullOrEmpty(connectionString))
        {
            return Ok(new { activities = new List<object>() });
        }

        var activities = new List<object>();

        try
        {
            Console.WriteLine($"========== AKTİVİTE İSTEĞİ ==========");
            Console.WriteLine($"Kullanıcı ID: {userId}");
            Console.WriteLine($"İstek Zamanı: {DateTime.Now:yyyy-MM-dd HH:mm:ss}");
            
            // Takip edilen kullanıcıların ID'lerini al
            var followedUserIds = new List<int>();
            using (var connection = new MySqlConnection(connectionString))
            {
                await connection.OpenAsync();

                var followQuery = "SELECT TakipEdilenId FROM Takip WHERE TakipEdenId = @UserId";

                
                using (var command = new MySqlCommand(followQuery, connection))
                {
                    command.Parameters.AddWithValue("@UserId", userId);
                    using (var reader = await command.ExecuteReaderAsync())
                    {
                        while (await reader.ReadAsync())
                        {
                            var followedId = reader.GetInt32(reader.GetOrdinal("TakipEdilenId"));
                            followedUserIds.Add(followedId);

                        }
                    }
                }
            }

            Console.WriteLine($"Takip Edilen Kullanıcı Sayısı: {followedUserIds.Count}");
            if (followedUserIds.Count > 0)
            {
                Console.WriteLine($"Takip Edilen ID'ler: {string.Join(", ", followedUserIds)}");
            }



            if (followedUserIds.Count == 0)
            {
                Console.WriteLine("⚠️ Takip edilen kullanıcı yok, tüm aktiviteler gösteriliyor...");
             
                
                // Tüm kullanıcıların son aktivitelerini çek
                var allReactions = await GetRecentReactions(connectionString, new List<int>());
                var allComments = await GetRecentComments(connectionString, new List<int>());
                var allRatings = await GetRecentRatings(connectionString, new List<int>());

                activities.AddRange(allReactions);
                activities.AddRange(allComments);
                activities.AddRange(allRatings);

                // Tarihe göre sırala
                activities = activities.OrderByDescending(a =>
                {
                    var activityType = a.GetType();
                    var createdAtProp = activityType.GetProperty("createdAt");
                    return createdAtProp?.GetValue(a) as DateTime? ?? DateTime.MinValue;
                }).Take(50).ToList();

                Console.WriteLine($"✅ Toplam Aktivite: {activities.Count}");
                Console.WriteLine("=====================================\n");
                return Ok(new { activities });
            }

            // Her tablo için aktiviteleri topla
           
            var reactions = await GetRecentReactions(connectionString, followedUserIds);
            Console.WriteLine($"📊 Reaction Sayısı: {reactions.Count}");

            
            var comments = await GetRecentComments(connectionString, followedUserIds);
            Console.WriteLine($"💬 Yorum Sayısı: {comments.Count}");
          
            
            var ratings = await GetRecentRatings(connectionString, followedUserIds);
            Console.WriteLine($"⭐ Puan Sayısı: {ratings.Count}");
  

            // Tüm aktiviteleri birleştir ve tarihe göre sırala
            activities.AddRange(reactions);
            activities.AddRange(comments);
            activities.AddRange(ratings);

            

            // Tarihe göre sırala (en yeni en üstte)
            activities = activities.OrderByDescending(a =>
            {
                var activityType = a.GetType();
                var createdAtProp = activityType.GetProperty("createdAt");
                return createdAtProp?.GetValue(a) as DateTime? ?? DateTime.MinValue;
            }).Take(50).ToList(); // Son 50 aktivite (en yeni tarihten en eskiye)

            Console.WriteLine($"✅ Toplam Aktivite (Sıralanmış): {activities.Count}");
            Console.WriteLine("=====================================\n");

            return Ok(new { activities });
        }
        catch (Exception ex)
        {
            Console.WriteLine($"❌ HATA: {ex.Message}");
            Console.WriteLine($"Stack Trace: {ex.StackTrace}");
            Console.WriteLine("=====================================\n");
            return Ok(new { activities = new List<object>() });
        }
    }

    private async Task<List<object>> GetRecentReactions(string connectionString, List<int> userIds)
    {
        Console.WriteLine("🔍 Reaction verileri çekiliyor...");
        var reactions = new List<object>();
        
        using (var connection = new MySqlConnection(connectionString))
        {
            await connection.OpenAsync();

            string query;
            if (userIds.Count == 0)
            {
                // Tüm kullanıcıların aktivitelerini getir
                query = @"
                    SELECT r.*, k.KullaniciAdi, k.Isim, k.Soyisim, k.ProfilResmi, k.Email
                    FROM Reaction r
                    INNER JOIN Kullanici k ON r.UserId = k.Id
                    ORDER BY r.CreatedAt DESC
                    LIMIT 30";
            }
            else
            {
                var userIdsString = string.Join(",", userIds);
                query = $@"
                    SELECT r.*, k.KullaniciAdi, k.Isim, k.Soyisim, k.ProfilResmi, k.Email
                    FROM Reaction r
                    INNER JOIN Kullanici k ON r.UserId = k.Id
                    WHERE r.UserId IN ({userIdsString})
                    ORDER BY r.CreatedAt DESC
                    LIMIT 30";
            }

           

            using (var command = new MySqlCommand(query, connection))
            {
                using (var reader = await command.ExecuteReaderAsync())
                {
                    while (await reader.ReadAsync())
                    {
                        var reaction = new
                        {
                            activityType = "reaction",
                            userId = reader.GetInt32(reader.GetOrdinal("UserId")),
                            userName = reader.IsDBNull(reader.GetOrdinal("KullaniciAdi")) ? "" : reader.GetString(reader.GetOrdinal("KullaniciAdi")),
                            userFullName = $"{(reader.IsDBNull(reader.GetOrdinal("Isim")) ? "" : reader.GetString(reader.GetOrdinal("Isim")))} {(reader.IsDBNull(reader.GetOrdinal("Soyisim")) ? "" : reader.GetString(reader.GetOrdinal("Soyisim")))}".Trim(),
                            userEmail = reader.IsDBNull(reader.GetOrdinal("Email")) ? "" : reader.GetString(reader.GetOrdinal("Email")),
                            contentType = reader.GetString(reader.GetOrdinal("ContentType")),
                            contentId = reader.GetInt32(reader.GetOrdinal("ContentId")).ToString(),
                            reactionType = reader.IsDBNull(reader.GetOrdinal("ReactionType")) ? null : reader.GetString(reader.GetOrdinal("ReactionType")),
                            createdAt = reader.GetDateTime(reader.GetOrdinal("CreatedAt"))
                        };
                        reactions.Add(reaction);
                        
                    }
                }
            }
        }

        Console.WriteLine($"   ✓ {reactions.Count} reaction bulundu");

        return reactions;
    }

    private async Task<List<object>> GetRecentComments(string connectionString, List<int> userIds)
    {
        Console.WriteLine("🔍 Yorum verileri çekiliyor...");
        var comments = new List<object>();
        
        using (var connection = new MySqlConnection(connectionString))
        {
            await connection.OpenAsync();

            string query;
            if (userIds.Count == 0)
            {
                // Tüm kullanıcıların aktivitelerini getir
                query = @"
                    SELECT mc.*, k.KullaniciAdi, k.Isim, k.Soyisim, k.ProfilResmi, k.Email
                    FROM MediaComments mc
                    INNER JOIN Kullanici k ON mc.KullaniciId = k.Id
                    ORDER BY mc.CreatedAt DESC
                    LIMIT 30";
            }
            else
            {
                var userIdsString = string.Join(",", userIds);
                query = $@"
                    SELECT mc.*, k.KullaniciAdi, k.Isim, k.Soyisim, k.ProfilResmi, k.Email
                    FROM MediaComments mc
                    INNER JOIN Kullanici k ON mc.KullaniciId = k.Id
                    WHERE mc.KullaniciId IN ({userIdsString})
                    ORDER BY mc.CreatedAt DESC
                    LIMIT 30";
            }

            using (var command = new MySqlCommand(query, connection))
            {
                using (var reader = await command.ExecuteReaderAsync())
                {
                    while (await reader.ReadAsync())
                    {
                        comments.Add(new
                        {
                            activityType = "comment",
                            userId = reader.GetInt32(reader.GetOrdinal("KullaniciId")),
                            userName = reader.IsDBNull(reader.GetOrdinal("KullaniciAdi")) ? "" : reader.GetString(reader.GetOrdinal("KullaniciAdi")),
                            userFullName = $"{(reader.IsDBNull(reader.GetOrdinal("Isim")) ? "" : reader.GetString(reader.GetOrdinal("Isim")))} {(reader.IsDBNull(reader.GetOrdinal("Soyisim")) ? "" : reader.GetString(reader.GetOrdinal("Soyisim")))}".Trim(),
                            userEmail = reader.IsDBNull(reader.GetOrdinal("Email")) ? "" : reader.GetString(reader.GetOrdinal("Email")),
                            mediaType = reader.GetString(reader.GetOrdinal("MediaType")),
                            mediaId = reader.GetInt32(reader.GetOrdinal("MediaId")).ToString(),
                            comment = reader.GetString(reader.GetOrdinal("Comment")),
                            createdAt = reader.GetDateTime(reader.GetOrdinal("CreatedAt"))
                        });
                    }
                }
            }
        }

        Console.WriteLine($"   ✓ {comments.Count} yorum bulundu");
        return comments;
    }

    private async Task<List<object>> GetRecentRatings(string connectionString, List<int> userIds)
    {
        Console.WriteLine("🔍 Puan verileri çekiliyor...");
        var ratings = new List<object>();
        
        using (var connection = new MySqlConnection(connectionString))
        {
            await connection.OpenAsync();

            string query;
            if (userIds.Count == 0)
            {
                // Tüm kullanıcıların aktivitelerini getir
                query = @"
                    SELECT mr.*, k.KullaniciAdi, k.Isim, k.Soyisim, k.ProfilResmi, k.Email
                    FROM MediaRatings mr
                    INNER JOIN Kullanici k ON mr.KullaniciId = k.Id
                    ORDER BY mr.CreatedAt DESC
                    LIMIT 30";
            }
            else
            {
                var userIdsString = string.Join(",", userIds);
                query = $@"
                    SELECT mr.*, k.KullaniciAdi, k.Isim, k.Soyisim, k.ProfilResmi, k.Email
                    FROM MediaRatings mr
                    INNER JOIN Kullanici k ON mr.KullaniciId = k.Id
                    WHERE mr.KullaniciId IN ({userIdsString})
                    ORDER BY mr.CreatedAt DESC
                    LIMIT 30";
            }

            using (var command = new MySqlCommand(query, connection))
            {
                using (var reader = await command.ExecuteReaderAsync())
                {
                    while (await reader.ReadAsync())
                    {
                        ratings.Add(new
                        {
                            activityType = "rating",
                            userId = reader.GetInt32(reader.GetOrdinal("KullaniciId")),
                            userName = reader.IsDBNull(reader.GetOrdinal("KullaniciAdi")) ? "" : reader.GetString(reader.GetOrdinal("KullaniciAdi")),
                            userFullName = $"{(reader.IsDBNull(reader.GetOrdinal("Isim")) ? "" : reader.GetString(reader.GetOrdinal("Isim")))} {(reader.IsDBNull(reader.GetOrdinal("Soyisim")) ? "" : reader.GetString(reader.GetOrdinal("Soyisim")))}".Trim(),
                            userEmail = reader.IsDBNull(reader.GetOrdinal("Email")) ? "" : reader.GetString(reader.GetOrdinal("Email")),
                            mediaType = reader.GetString(reader.GetOrdinal("MediaType")),
                            mediaId = reader.GetInt32(reader.GetOrdinal("MediaId")).ToString(),
                            rating = reader.GetDecimal(reader.GetOrdinal("Rating")),
                            createdAt = reader.GetDateTime(reader.GetOrdinal("CreatedAt"))
                        });
                    }
                }
            }
        }

        Console.WriteLine($"   ✓ {ratings.Count} puan bulundu");
        return ratings;
    }

    // Aktiviteye tepki verme
    [HttpPost("react")]
    public async Task<IActionResult> ReactToActivity([FromBody] ActivityReactionDto request)
    {
        var connectionString = _config.GetConnectionString("MyDatabaseConnection");
        if (string.IsNullOrEmpty(connectionString))
            return BadRequest(new { mesaj = "Veritabanı bağlantısı yapılandırılmamış" });

        try
        {
            using (var connection = new MySqlConnection(connectionString))
            {
                await connection.OpenAsync();

                // Email'den UserId al
                int userId;
                var userQuery = "SELECT Id FROM Kullanici WHERE Email = @Email";
                using (var cmd = new MySqlCommand(userQuery, connection))
                {
                    cmd.Parameters.AddWithValue("@Email", request.Email);
                    var result = await cmd.ExecuteScalarAsync();
                    if (result == null)
                        return NotFound(new { mesaj = "Kullanıcı bulunamadı" });
                    userId = Convert.ToInt32(result);
                }

                // Aktivite için unique ID oluştur: activityType_userId_contentId
                var activityId = $"{request.ActivityType}_{request.ActivityUserId}_{request.ActivityContentId}";

                // Mevcut tepkiyi kontrol et
                var checkQuery = "SELECT Id, ReactionType FROM Reaction WHERE UserId = @UserId AND ContentType = 'post' AND ContentId = @ContentId";
                int? existingId = null;
                string? existingReaction = null;

                using (var cmd = new MySqlCommand(checkQuery, connection))
                {
                    cmd.Parameters.AddWithValue("@UserId", userId);
                    cmd.Parameters.AddWithValue("@ContentId", activityId);
                    using (var reader = await cmd.ExecuteReaderAsync())
                    {
                        if (await reader.ReadAsync())
                        {
                            existingId = reader.GetInt32(0);
                            existingReaction = reader.IsDBNull(1) ? null : reader.GetString(1);
                        }
                    }
                }

                if (existingId.HasValue)
                {
                    // Aynı tepki ise kaldır, farklı ise güncelle
                    if (existingReaction == request.ReactionType)
                    {
                        var deleteQuery = "DELETE FROM Reaction WHERE Id = @Id";
                        using (var cmd = new MySqlCommand(deleteQuery, connection))
                        {
                            cmd.Parameters.AddWithValue("@Id", existingId.Value);
                            await cmd.ExecuteNonQueryAsync();
                        }
                        return Ok(new { mesaj = "Tepki kaldırıldı", action = "removed" });
                    }
                    else
                    {
                        var updateQuery = "UPDATE Reaction SET ReactionType = @ReactionType WHERE Id = @Id";
                        using (var cmd = new MySqlCommand(updateQuery, connection))
                        {
                            cmd.Parameters.AddWithValue("@ReactionType", request.ReactionType);
                            cmd.Parameters.AddWithValue("@Id", existingId.Value);
                            await cmd.ExecuteNonQueryAsync();
                        }
                        return Ok(new { mesaj = "Tepki güncellendi", action = "updated" });
                    }
                }
                else
                {
                    // Yeni tepki ekle
                    var insertQuery = @"INSERT INTO Reaction (UserId, ContentType, ContentId, ReactionType, CreatedAt) 
                                       VALUES (@UserId, 'post', @ContentId, @ReactionType, @CreatedAt)";
                    using (var cmd = new MySqlCommand(insertQuery, connection))
                    {
                        cmd.Parameters.AddWithValue("@UserId", userId);
                        cmd.Parameters.AddWithValue("@ContentId", activityId);
                        cmd.Parameters.AddWithValue("@ReactionType", request.ReactionType);
                        cmd.Parameters.AddWithValue("@CreatedAt", DateTime.Now);
                        await cmd.ExecuteNonQueryAsync();
                    }
                    return Ok(new { mesaj = "Tepki eklendi", action = "added" });
                }
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Tepki hatası: {ex.Message}");
            return StatusCode(500, new { mesaj = "Tepki işlemi başarısız", hata = ex.Message });
        }
    }

    // Aktiviteye yorum yapma
    [HttpPost("comment")]
    public async Task<IActionResult> CommentOnActivity([FromBody] ActivityCommentDto request)
    {
        var connectionString = _config.GetConnectionString("MyDatabaseConnection");
        if (string.IsNullOrEmpty(connectionString))
            return BadRequest(new { mesaj = "Veritabanı bağlantısı yapılandırılmamış" });

        try
        {
            using (var connection = new MySqlConnection(connectionString))
            {
                await connection.OpenAsync();

                // Email'den UserId al
                int userId;
                var userQuery = "SELECT Id FROM Kullanici WHERE Email = @Email";
                using (var cmd = new MySqlCommand(userQuery, connection))
                {
                    cmd.Parameters.AddWithValue("@Email", request.Email);
                    var result = await cmd.ExecuteScalarAsync();
                    if (result == null)
                        return NotFound(new { mesaj = "Kullanıcı bulunamadı" });
                    userId = Convert.ToInt32(result);
                }

                // Aktivite için unique ID
                var activityId = $"{request.ActivityType}_{request.ActivityUserId}_{request.ActivityContentId}";

                // Yorum ekle
                var insertQuery = @"INSERT INTO MediaComments (KullaniciId, MediaType, MediaId, Comment, CreatedAt) 
                                   VALUES (@KullaniciId, 'post', @MediaId, @Comment, @CreatedAt)";
                
                using (var cmd = new MySqlCommand(insertQuery, connection))
                {
                    cmd.Parameters.AddWithValue("@KullaniciId", userId);
                    cmd.Parameters.AddWithValue("@MediaId", activityId);
                    cmd.Parameters.AddWithValue("@Comment", request.Comment);
                    cmd.Parameters.AddWithValue("@CreatedAt", DateTime.Now);
                    await cmd.ExecuteNonQueryAsync();
                }

                return Ok(new { mesaj = "Yorum eklendi" });
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Yorum hatası: {ex.Message}");
            return StatusCode(500, new { mesaj = "Yorum eklenemedi", hata = ex.Message });
        }
    }

    // Aktivitenin tepkilerini getir
    [HttpGet("reactions/{activityType}/{activityUserId}/{activityContentId}")]
    public async Task<IActionResult> GetActivityReactions(string activityType, int activityUserId, string activityContentId)
    {
        var connectionString = _config.GetConnectionString("MyDatabaseConnection");
        if (string.IsNullOrEmpty(connectionString))
            return Ok(new { reactions = new List<object>(), reactionCounts = new Dictionary<string, int>() });

        try
        {
            using (var connection = new MySqlConnection(connectionString))
            {
                await connection.OpenAsync();

                var activityId = $"{activityType}_{activityUserId}_{activityContentId}";

                var query = @"SELECT r.Id, r.UserId, r.ReactionType, r.CreatedAt, k.KullaniciAdi, k.Isim, k.Soyisim 
                             FROM Reaction r 
                             INNER JOIN Kullanici k ON r.UserId = k.Id 
                             WHERE r.ContentType = 'post' AND r.ContentId = @ContentId 
                             ORDER BY r.CreatedAt DESC";

                var reactions = new List<object>();
                var reactionCounts = new Dictionary<string, int>();

                using (var cmd = new MySqlCommand(query, connection))
                {
                    cmd.Parameters.AddWithValue("@ContentId", activityId);

                    using (var reader = await cmd.ExecuteReaderAsync())
                    {
                        while (await reader.ReadAsync())
                        {
                            var reactionType = reader.IsDBNull(2) ? "like" : reader.GetString(2);
                            
                            reactions.Add(new
                            {
                                id = reader.GetInt32(0),
                                userId = reader.GetInt32(1),
                                reactionType = reactionType,
                                createdAt = reader.GetDateTime(3),
                                userName = reader.IsDBNull(4) ? "" : reader.GetString(4),
                                userFullName = $"{(reader.IsDBNull(5) ? "" : reader.GetString(5))} {(reader.IsDBNull(6) ? "" : reader.GetString(6))}".Trim()
                            });

                            if (!reactionCounts.ContainsKey(reactionType))
                                reactionCounts[reactionType] = 0;
                            reactionCounts[reactionType]++;
                        }
                    }
                }

                return Ok(new { reactions, reactionCounts });
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Tepki listeleme hatası: {ex.Message}");
            return Ok(new { reactions = new List<object>(), reactionCounts = new Dictionary<string, int>() });
        }
    }

    // Aktivitenin yorumlarını getir
    [HttpGet("comments/{activityType}/{activityUserId}/{activityContentId}")]
    public async Task<IActionResult> GetActivityComments(string activityType, int activityUserId, string activityContentId)
    {
        var connectionString = _config.GetConnectionString("MyDatabaseConnection");
        if (string.IsNullOrEmpty(connectionString))
            return Ok(new { comments = new List<object>() });

        try
        {
            using (var connection = new MySqlConnection(connectionString))
            {
                await connection.OpenAsync();

                var activityId = $"{activityType}_{activityUserId}_{activityContentId}";

                var query = @"SELECT mc.Id, mc.KullaniciId, mc.Comment, mc.CreatedAt, k.KullaniciAdi, k.Isim, k.Soyisim 
                             FROM MediaComments mc 
                             INNER JOIN Kullanici k ON mc.KullaniciId = k.Id 
                             WHERE mc.MediaType = 'post' AND mc.MediaId = @MediaId 
                             ORDER BY mc.CreatedAt DESC";

                var comments = new List<object>();

                using (var cmd = new MySqlCommand(query, connection))
                {
                    cmd.Parameters.AddWithValue("@MediaId", activityId);

                    using (var reader = await cmd.ExecuteReaderAsync())
                    {
                        while (await reader.ReadAsync())
                        {
                            comments.Add(new
                            {
                                id = reader.GetInt32(0),
                                userId = reader.GetInt32(1),
                                comment = reader.GetString(2),
                                createdAt = reader.GetDateTime(3),
                                userName = reader.IsDBNull(4) ? "" : reader.GetString(4),
                                userFullName = $"{(reader.IsDBNull(5) ? "" : reader.GetString(5))} {(reader.IsDBNull(6) ? "" : reader.GetString(6))}".Trim()
                            });
                        }
                    }
                }

                return Ok(new { comments });
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Yorum listeleme hatası: {ex.Message}");
            return Ok(new { comments = new List<object>() });
        }
    }

    // Kullanıcının bir aktiviteye verdiği tepkiyi getir
    [HttpGet("user-reaction/{email}/{activityType}/{activityUserId}/{activityContentId}")]
    public async Task<IActionResult> GetUserReaction(string email, string activityType, int activityUserId, string activityContentId)
    {
        var connectionString = _config.GetConnectionString("MyDatabaseConnection");
        if (string.IsNullOrEmpty(connectionString))
            return Ok(new { hasReaction = false, reactionType = (string?)null });

        try
        {
            using (var connection = new MySqlConnection(connectionString))
            {
                await connection.OpenAsync();

                // Email'den UserId al
                int userId;
                var userQuery = "SELECT Id FROM Kullanici WHERE Email = @Email";
                using (var cmd = new MySqlCommand(userQuery, connection))
                {
                    cmd.Parameters.AddWithValue("@Email", email);
                    var result = await cmd.ExecuteScalarAsync();
                    if (result == null)
                        return Ok(new { hasReaction = false, reactionType = (string?)null });
                    userId = Convert.ToInt32(result);
                }

                var activityId = $"{activityType}_{activityUserId}_{activityContentId}";

                var query = "SELECT ReactionType FROM Reaction WHERE UserId = @UserId AND ContentType = 'post' AND ContentId = @ContentId";
                
                using (var cmd = new MySqlCommand(query, connection))
                {
                    cmd.Parameters.AddWithValue("@UserId", userId);
                    cmd.Parameters.AddWithValue("@ContentId", activityId);
                    
                    var result = await cmd.ExecuteScalarAsync();
                    if (result != null)
                    {
                        return Ok(new { hasReaction = true, reactionType = result.ToString() });
                    }
                }

                return Ok(new { hasReaction = false, reactionType = (string?)null });
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Kullanıcı tepkisi kontrol hatası: {ex.Message}");
            return Ok(new { hasReaction = false, reactionType = (string?)null });
        }
    }
}

public class ActivityReactionDto
{
    public required string Email { get; set; }
    public required string ActivityType { get; set; }
    public int ActivityUserId { get; set; }
    public required string ActivityContentId { get; set; }
    public required string ReactionType { get; set; }
}

public class ActivityCommentDto
{
    public required string Email { get; set; }
    public required string ActivityType { get; set; }
    public int ActivityUserId { get; set; }
    public required string ActivityContentId { get; set; }
    public required string Comment { get; set; }
}
