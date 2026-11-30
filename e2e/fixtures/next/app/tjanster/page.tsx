import { getContent } from "sitecms-next";

export default async function Services() {
  const { services } = await getContent();
  return (
    <main>
      <h1>Tjänster</h1>
      <ul data-testid="services">
        {services.map((service) => (
          <li key={service.title} data-testid="service">
            <strong data-testid="service-title">{service.title}</strong> — <span data-testid="service-description">{service.description}</span>{" "}
            <em data-testid="service-price">{service.price}</em>
          </li>
        ))}
      </ul>
    </main>
  );
}
